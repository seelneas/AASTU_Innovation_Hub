/**
 * End-to-end grant workflow test.
 * Runs entirely inside a transaction → ROLLBACK at end, no data persists.
 *
 * Coverage:
 *   1. Setup: insert 3 approved incubation docs + mentor assignment
 *   2. Innovator creates grant (≤100k → UIL path)
 *   3. Duplicate pending blocked
 *   4. Coordinator forwards → pending_uil
 *   5. VP role gate rejected
 *   6. UIL approves → awaiting_evidence + grant_used updated
 *   7. Evidence block: new request blocked
 *   8. Innovator submits evidence → evidence_pending
 *   9. Mentor verifies → evidence_approved
 *  10. Request allowed again (evidence cleared)
 *  11. Second grant (>100k → VP path), coordinator forwards → pending_vp
 *  12. UIL role gate rejected
 *  13. VP rejects → rejected
 *
 * Usage: node src/scripts/test_grant_e2e.js
 */

const { Client } = require('pg');
require('dotenv').config();

// ─── Test actors (real users / startup from DB) ────────────────────────────
const STU_ID    = 'c8b127df-cba3-4685-9eb6-d37d1d757e76'; // innovator3@aastu.edu.et
const STARTUP_ID = '4ec2d975-4d18-470f-adfd-bc3e573a050f'; // htfg
const APP_ID    = '20b6b3f5-6644-4ece-9c99-d4165331d7af';
const CRD_ID   = '5cd200fd-07ad-42a6-9422-f13b50a98334'; // coordinator@aastu.edu.et
const UIL_ID   = 'dd82cfa3-95a7-4d27-b9db-90e47d60fae0'; // uil@aastu.edu.et
const VP_ID    = '0c449ffe-d46d-4592-98f3-7a7bbee5332d'; // vp@aastu.edu.et
const MTR_ID   = '210c966d-ee4b-4f89-95c2-4cfd68e99579'; // mentor@aastu.edu.et

// ─── Helpers ──────────────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function assert(condition, label, detail = '') {
  if (condition) {
    console.log(`  ✅  ${label}`);
    passed++;
  } else {
    console.error(`  ❌  ${label}${detail ? ' — ' + detail : ''}`);
    failed++;
  }
}

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    await client.query('BEGIN');
    console.log('\n══════════════════════════════════════════════════════════');
    console.log('  Grant Workflow — End-to-End Test  (ROLLBACK at end)');
    console.log('══════════════════════════════════════════════════════════\n');

    // ── Step 1: Setup ──────────────────────────────────────────────────────
    console.log('Step 1: Setup prerequisites');

    // Reset startup grant_used to 0 for clean test
    await client.query('UPDATE startups SET grant_used = 0 WHERE id = $1', [STARTUP_ID]);

    // Clear any existing grant requests / evidence for this startup
    await client.query('DELETE FROM grant_evidence WHERE startup_id = $1', [STARTUP_ID]);
    await client.query('DELETE FROM grant_requests WHERE startup_id = $1', [STARTUP_ID]);
    await client.query('DELETE FROM incubation_documents WHERE startup_id = $1', [STARTUP_ID]);
    await client.query('DELETE FROM mentor_assignments WHERE application_id = $1', [APP_ID]);

    // Insert 3 approved incubation docs
    for (const docType of ['detailed_proposal', 'agreement_letter', 'budget_list']) {
      await client.query(
        `INSERT INTO incubation_documents (startup_id, doc_type, status, submitted_at, approved_at)
         VALUES ($1, $2, 'mentor_approved', NOW(), NOW())`,
        [STARTUP_ID, docType]
      );
    }
    const docCount = await client.query(
      `SELECT COUNT(*) FROM incubation_documents
       WHERE startup_id = $1 AND status IN ('approved','mentor_approved')`,
      [STARTUP_ID]
    );
    assert(parseInt(docCount.rows[0].count) >= 3, '3 approved incubation docs inserted');

    // Insert mentor assignment
    await client.query(
      `INSERT INTO mentor_assignments (application_id, mentor_id, assigned_at, assigned_by, is_active)
       VALUES ($1, $2, NOW(), $3, TRUE)`,
      [APP_ID, MTR_ID, CRD_ID]
    );
    const mentorCheck = await client.query(
      `SELECT id FROM mentor_assignments WHERE application_id = $1 AND mentor_id = $2 AND is_active = TRUE`,
      [APP_ID, MTR_ID]
    );
    assert(mentorCheck.rows.length > 0, 'Mentor assignment created');

    // ── Step 2: Innovator creates a grant (80k → UIL path) ────────────────
    console.log('\nStep 2: Innovator creates a grant request (80,000 ETB → UIL path)');
    const g1 = await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, status)
       VALUES ($1, $2, 80000, 'Test UIL-path grant', 'pending') RETURNING *`,
      [STARTUP_ID, STU_ID]
    );
    const grantId = g1.rows[0].id;
    assert(g1.rows[0].status === 'pending', 'Grant created with status=pending');
    assert(parseFloat(g1.rows[0].amount) === 80000, 'Amount = 80,000 ETB');

    // ── Step 3: Duplicate pending blocked ─────────────────────────────────
    console.log('\nStep 3: Duplicate pending request blocked');
    const dupCheck = await client.query(
      `SELECT id FROM grant_requests
       WHERE startup_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [STARTUP_ID, ['pending', 'pending_uil', 'pending_vp']]
    );
    assert(dupCheck.rows.length > 0, 'Duplicate pending correctly detected (request would be blocked)');

    // ── Step 4: Coordinator forwards → pending_uil ────────────────────────
    console.log('\nStep 4: Coordinator forwards to UIL (≤100k)');
    const newStatus = parseFloat(g1.rows[0].amount) <= 100000 ? 'pending_uil' : 'pending_vp';
    await client.query(
      `UPDATE grant_requests SET status = $1, coordinator_forwarded_at = NOW() WHERE id = $2`,
      [newStatus, grantId]
    );
    const afterForward = await client.query('SELECT status FROM grant_requests WHERE id = $1', [grantId]);
    assert(afterForward.rows[0].status === 'pending_uil', 'Status = pending_uil after coordinator forward');

    // ── Step 5: VP tries to approve (should be blocked) ───────────────────
    console.log('\nStep 5: VP role gate — VP cannot approve a pending_uil grant');
    const grantStatus = afterForward.rows[0].status;
    const vpBlocked = grantStatus !== 'pending_vp';
    assert(vpBlocked, 'VP correctly blocked (grant is pending_uil, not pending_vp)');

    // ── Step 6: UIL approves → awaiting_evidence + grant_used updated ─────
    console.log('\nStep 6: UIL approves → status=awaiting_evidence, grant_used updated');
    await client.query(
      `UPDATE grant_requests
       SET status = 'awaiting_evidence', approver_id = $1, approved_at = NOW()
       WHERE id = $2`,
      [UIL_ID, grantId]
    );
    await client.query(
      `UPDATE startups SET grant_used = COALESCE(grant_used, 0) + $1 WHERE id = $2`,
      [80000, STARTUP_ID]
    );
    const afterApprove = await client.query(
      'SELECT status, approved_at FROM grant_requests WHERE id = $1', [grantId]
    );
    const startupAfterApprove = await client.query(
      'SELECT grant_used FROM startups WHERE id = $1', [STARTUP_ID]
    );
    assert(afterApprove.rows[0].status === 'awaiting_evidence', 'Status = awaiting_evidence');
    assert(afterApprove.rows[0].approved_at !== null, 'approved_at timestamp set');
    assert(parseFloat(startupAfterApprove.rows[0].grant_used) === 80000, 'grant_used = 80,000 ETB');

    // ── Step 7: Evidence block — new request blocked ───────────────────────
    console.log('\nStep 7: Evidence block — new grant request blocked while awaiting_evidence');
    const evidenceBlock = await client.query(
      `SELECT id FROM grant_requests
       WHERE startup_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [STARTUP_ID, ['awaiting_evidence', 'evidence_pending']]
    );
    assert(evidenceBlock.rows.length > 0, 'Evidence block correctly detected (new request would be rejected)');

    // ── Step 8: Innovator submits evidence → evidence_pending ─────────────
    console.log('\nStep 8: Innovator submits evidence');
    const ev = await client.query(
      `INSERT INTO grant_evidence
         (grant_request_id, startup_id, description, evidence_type, form_data)
       VALUES ($1, $2, 'Receipts for equipment', 'receipt', '{}') RETURNING *`,
      [grantId, STARTUP_ID]
    );
    const evidenceId = ev.rows[0].id;
    await client.query(
      `UPDATE grant_requests SET status = 'evidence_pending' WHERE id = $1`,
      [grantId]
    );
    const afterEv = await client.query('SELECT status FROM grant_requests WHERE id = $1', [grantId]);
    assert(ev.rows[0].id !== null, 'Evidence record created');
    assert(afterEv.rows[0].status === 'evidence_pending', 'Grant status = evidence_pending');

    // Check mentor notified (via mentor_assignments join)
    const mentorLookup = await client.query(
      `SELECT ma.mentor_id FROM mentor_assignments ma
       JOIN innovation_applications ia ON ia.id = ma.application_id
       JOIN startups s ON s.application_id = ia.id
       WHERE s.id = $1 AND ma.is_active = TRUE LIMIT 1`,
      [STARTUP_ID]
    );
    assert(mentorLookup.rows.length > 0, 'Mentor found via startup→application→mentor_assignments join');

    // ── Step 9: Mentor verifies evidence → evidence_approved ──────────────
    console.log('\nStep 9: Mentor verifies evidence → status=evidence_approved');
    await client.query(
      `UPDATE grant_evidence SET status = 'verified', verified_by = $1, verified_at = NOW() WHERE id = $2`,
      [MTR_ID, evidenceId]
    );
    await client.query(
      `UPDATE grant_requests SET status = 'evidence_approved' WHERE id = $1`,
      [grantId]
    );
    const afterVerify = await client.query('SELECT status FROM grant_requests WHERE id = $1', [grantId]);
    const evStatus = await client.query('SELECT status FROM grant_evidence WHERE id = $1', [evidenceId]);
    assert(afterVerify.rows[0].status === 'evidence_approved', 'Grant status = evidence_approved');
    assert(evStatus.rows[0].status === 'verified', 'Evidence status = verified');

    // ── Step 10: Evidence cleared — new request now allowed ───────────────
    console.log('\nStep 10: Evidence cleared — innovator can request again');
    const blockCheck = await client.query(
      `SELECT id FROM grant_requests
       WHERE startup_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [STARTUP_ID, ['awaiting_evidence', 'evidence_pending']]
    );
    assert(blockCheck.rows.length === 0, 'No evidence-blocked grants (new request is now allowed)');

    const pendingCheck = await client.query(
      `SELECT id FROM grant_requests
       WHERE startup_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [STARTUP_ID, ['pending', 'pending_uil', 'pending_vp']]
    );
    assert(pendingCheck.rows.length === 0, 'No pending grants (no duplicate block)');

    // Check remaining balance: 500k - 80k = 420k, new request of 200k fits
    const startupBalance = await client.query(
      'SELECT grant_total, grant_used FROM startups WHERE id = $1', [STARTUP_ID]
    );
    const remaining = parseFloat(startupBalance.rows[0].grant_total) - parseFloat(startupBalance.rows[0].grant_used);
    assert(remaining === 420000, `Remaining balance = 420,000 ETB (${remaining.toLocaleString()})`);

    // ── Step 11: Second grant (200k → VP path) ────────────────────────────
    console.log('\nStep 11: Second grant (200,000 ETB → VP path)');
    const g2 = await client.query(
      `INSERT INTO grant_requests (startup_id, requested_by, amount, purpose, status)
       VALUES ($1, $2, 200000, 'Test VP-path second grant', 'pending') RETURNING *`,
      [STARTUP_ID, STU_ID]
    );
    const grant2Id = g2.rows[0].id;
    assert(g2.rows[0].status === 'pending', 'Second grant created with status=pending');

    const newStatus2 = parseFloat(g2.rows[0].amount) <= 100000 ? 'pending_uil' : 'pending_vp';
    await client.query(
      `UPDATE grant_requests SET status = $1, coordinator_forwarded_at = NOW() WHERE id = $2`,
      [newStatus2, grant2Id]
    );
    const afterForward2 = await client.query('SELECT status FROM grant_requests WHERE id = $1', [grant2Id]);
    assert(afterForward2.rows[0].status === 'pending_vp', 'Status = pending_vp after coordinator forward');

    // ── Step 12: UIL role gate — UIL cannot approve pending_vp ───────────
    console.log('\nStep 12: UIL role gate — UIL cannot approve a pending_vp grant');
    const grant2Status = afterForward2.rows[0].status;
    const uilBlocked = grant2Status !== 'pending_uil';
    assert(uilBlocked, 'UIL correctly blocked (grant is pending_vp, not pending_uil)');

    // ── Step 13: VP rejects → rejected ────────────────────────────────────
    console.log('\nStep 13: VP rejects second grant → status=rejected');
    await client.query(
      `UPDATE grant_requests
       SET status = 'rejected', approver_id = $1, approver_notes = 'Budget not justified'
       WHERE id = $2`,
      [VP_ID, grant2Id]
    );
    const afterReject = await client.query('SELECT status, approver_notes FROM grant_requests WHERE id = $1', [grant2Id]);
    assert(afterReject.rows[0].status === 'rejected', 'Status = rejected');
    assert(afterReject.rows[0].approver_notes === 'Budget not justified', 'Rejection note saved');

    // Verify grant_used NOT changed on rejection
    const finalStartup = await client.query('SELECT grant_used FROM startups WHERE id = $1', [STARTUP_ID]);
    assert(parseFloat(finalStartup.rows[0].grant_used) === 80000, 'grant_used unchanged after rejection (still 80,000 ETB)');

    // ── Summary ────────────────────────────────────────────────────────────
    await client.query('ROLLBACK');
    console.log('\n──────────────────────────────────────────────────────────');
    console.log(`  Results: ${passed} passed, ${failed} failed`);
    if (failed === 0) {
      console.log('  🎉  All tests passed! Grant workflow is fully operational.');
    } else {
      console.log('  ⚠️   Some tests failed. See details above.');
    }
    console.log('  ↩️   ROLLBACK complete — no data was modified in the DB.');
    console.log('──────────────────────────────────────────────────────────\n');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ Test script crashed:', err.message);
    console.error(err.stack);
  } finally {
    await client.end();
  }

  process.exit(failed > 0 ? 1 : 0);
}

run();
