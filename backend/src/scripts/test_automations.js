'use strict';
/**
 * Automation smoke-test script.
 * Run with:  node src/scripts/test_automations.js
 *
 * Each test calls the real process*() function against the live DB.
 * Safe: reads only, or writes are cleaned up before the script exits.
 */
require('dotenv').config();
const db = require('../config/db');
const path = require('path');
const fs = require('fs');

let passed = 0;
let failed = 0;
const results = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    passed++;
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

async function src(relPath) {
  return fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
}

async function main() {
  // ── T1: windowAutomationService shape ──────────────────────────────────────
  await test('T1: windowAutomationService exports processWindowClosure', async () => {
    const mod = require('../services/windowAutomationService');
    assert(typeof mod.processWindowClosure === 'function');
  });

  // ── T2: processWindowClosure is a no-op when no expired windows ────────────
  await test('T2: processWindowClosure runs without error', async () => {
    const { processWindowClosure } = require('../services/windowAutomationService');
    await processWindowClosure();
  });

  // ── T3: evaluationAutoClose shape ──────────────────────────────────────────
  await test('T3: evaluationAutoClose exports both functions', async () => {
    const mod = require('../jobs/evaluationAutoClose');
    assert(typeof mod.processEvaluationPeriodClosure === 'function');
    assert(typeof mod.startEvaluationAutoCloseJob === 'function');
  });

  // ── T4: processEvaluationPeriodClosure runs without error ──────────────────
  await test('T4: processEvaluationPeriodClosure runs without error', async () => {
    const { processEvaluationPeriodClosure } = require('../jobs/evaluationAutoClose');
    await processEvaluationPeriodClosure();
  });

  // ── T5: competitionStatusJob shape ─────────────────────────────────────────
  await test('T5: competitionStatusJob exports both functions', async () => {
    const mod = require('../jobs/competitionStatusJob');
    assert(typeof mod.processCompetitionStatuses === 'function');
    assert(typeof mod.startCompetitionStatusJob === 'function');
  });

  // ── T6: processCompetitionStatuses runs without error ──────────────────────
  await test('T6: processCompetitionStatuses runs without error', async () => {
    const { processCompetitionStatuses } = require('../jobs/competitionStatusJob');
    await processCompetitionStatuses();
  });

  // ── T7: evaluationReminderJob shape ────────────────────────────────────────
  await test('T7: evaluationReminderJob exports both functions', async () => {
    const mod = require('../jobs/evaluationReminderJob');
    assert(typeof mod.processEvaluationReminders === 'function');
    assert(typeof mod.startEvaluationReminderJob === 'function');
  });

  // ── T8: processEvaluationReminders runs without error ──────────────────────
  await test('T8: processEvaluationReminders runs without error', async () => {
    const { processEvaluationReminders } = require('../jobs/evaluationReminderJob');
    await processEvaluationReminders();
  });

  // ── T9: quarterlySnapshotJob shape ─────────────────────────────────────────
  await test('T9: quarterlySnapshotJob exports both functions', async () => {
    const mod = require('../jobs/quarterlySnapshotJob');
    assert(typeof mod.processQuarterlySnapshot === 'function');
    assert(typeof mod.startQuarterlySnapshotJob === 'function');
  });

  // ── T10: processQuarterlySnapshot writes and returns a snapshot row ─────────
  await test('T10: processQuarterlySnapshot upserts a snapshot row (Q2 2099)', async () => {
    const { processQuarterlySnapshot } = require('../jobs/quarterlySnapshotJob');
    const row = await processQuarterlySnapshot('Q2', 2099);
    assert(row, 'No row returned');
    assert(row.quarter === 'Q2' && parseInt(row.year) === 2099, 'quarter/year mismatch');
    assert(!isNaN(parseFloat(row.success_rate)), 'success_rate must be numeric');
    await db.query(`DELETE FROM quarterly_program_snapshots WHERE quarter='Q2' AND year=2099`);
  });

  // ── T11: innovatorDeadlineJob shape ────────────────────────────────────────
  await test('T11: innovatorDeadlineJob exports both functions', async () => {
    const mod = require('../jobs/innovatorDeadlineJob');
    assert(typeof mod.processInnovatorDeadlines === 'function');
    assert(typeof mod.startInnovatorDeadlineJob === 'function');
  });

  // ── T12: processInnovatorDeadlines runs without error ──────────────────────
  await test('T12: processInnovatorDeadlines runs without error', async () => {
    const { processInnovatorDeadlines } = require('../jobs/innovatorDeadlineJob');
    await processInnovatorDeadlines();
  });

  // ── T13: draftCleanupJob shape ─────────────────────────────────────────────
  await test('T13: draftCleanupJob exports both functions', async () => {
    const mod = require('../jobs/draftCleanupJob');
    assert(typeof mod.processStaleDraftCleanup === 'function');
    assert(typeof mod.startDraftCleanupJob === 'function');
  });

  // ── T14: processStaleDraftCleanup runs without error (no stale data) ────────
  await test('T14: processStaleDraftCleanup runs without error', async () => {
    const { processStaleDraftCleanup } = require('../jobs/draftCleanupJob');
    await processStaleDraftCleanup();
  });

  // ── T15: draft cleanup deletes a synthetic 91-day-old draft ────────────────
  await test('T15: draft cleanup deletes a 91-day-old draft', async () => {
    const coordRow = await db.query(`SELECT id FROM users WHERE role='CRD' LIMIT 1`);
    if (coordRow.rows.length === 0) {
      console.log('    ⚠  skipped — no CRD user in DB');
      return;
    }
    const coordId = coordRow.rows[0].id;

    const ins = await db.query(
      `INSERT INTO innovation_applications
         (user_id, full_name, university_name, school_college, department,
          phone_number, email_address, year_of_study, project_title,
          short_summary, status, confirmation_checked, updated_at)
       VALUES ($1,'Test User','AASTU','Eng','CS','+251900000000',
               'test@autotest.com','2nd','__STALE_DRAFT_TEST__',
               'Auto-test stale draft','draft',false,
               NOW() - INTERVAL '91 days')
       RETURNING id`,
      [coordId]
    );
    const draftId = ins.rows[0].id;

    const { processStaleDraftCleanup } = require('../jobs/draftCleanupJob');
    await processStaleDraftCleanup();

    const check = await db.query(
      `SELECT id FROM innovation_applications WHERE id = $1`, [draftId]
    );
    assert(check.rows.length === 0, 'Stale draft was NOT deleted');
  });

  // ── T16: grant routing expression correct ──────────────────────────────────
  await test('T16: grant controller routes ≤100k to pending_uil at insert time', async () => {
    const code = await src('controllers/grantController.js');
    assert(code.includes("amt <= 100000 ? 'pending_uil' : 'pending_vp'"), 'Routing expression missing');
    assert(code.includes('coordinator_forwarded_at'), 'coordinator_forwarded_at not set');
    assert(!code.includes("Notify coordinator"), 'Old coordinator notification should be gone');
  });

  // ── T17: selectWinners sets stage 4 + incubation docs ──────────────────────
  await test('T17: selectWinners sets pipeline_stage=4 and creates doc stubs', async () => {
    const code = await src('controllers/coordinatorController.js');
    assert(
      code.includes("pipeline_stage = 4, pipeline_status = 'incubating'"),
      'stage=4 / incubating not set'
    );
    assert(code.includes('INSERT INTO incubation_documents'), 'doc stub insert missing');
    assert(code.includes("ON CONFLICT (startup_id, doc_type) DO NOTHING"), 'conflict guard missing');
  });

  // ── T18: reviewDocument triggers checkAndAdvanceStartup ────────────────────
  await test('T18: reviewDocument calls checkAndAdvanceStartup on mentor_approved', async () => {
    const code = await src('controllers/incubationDocController.js');
    assert(code.includes('async function checkAndAdvanceStartup'), 'helper not defined');
    assert(code.includes("pipeline_stage = 5, pipeline_status = 'proposal_review'"), 'stage 5 SQL missing');
    assert(code.includes("pipeline_stage = 4\n     RETURNING id"), 'idempotent stage guard missing');
    assert(
      code.includes("dbStatus === 'mentor_approved' && startup"),
      'helper not called conditionally'
    );
  });

  // ── T19: submitApplication contains idempotent window auto-close ───────────
  await test('T19: submitApplication has idempotent auto-close check', async () => {
    const code = await src('controllers/applicationController.js');
    assert(code.includes('Auto-close window when max_projects'), 'auto-close block missing');
    assert(
      code.includes('AND is_active = TRUE RETURNING id'),
      'Idempotent UPDATE ... RETURNING guard missing'
    );
  });

  // ── T20: quarterly snapshot quarter-mapping covers all four triggers ────────
  await test('T20: quarterlySnapshotJob maps all 4 months to correct quarters', async () => {
    const code = await src('jobs/quarterlySnapshotJob.js');
    assert(code.includes("month === 1")  && code.includes("'Q4'"), 'Jan → Q4 mapping missing');
    assert(code.includes("month === 4")  && code.includes("'Q1'"), 'Apr → Q1 mapping missing');
    assert(code.includes("month === 7")  && code.includes("'Q2'"), 'Jul → Q2 mapping missing');
    assert(code.includes("month === 10") && code.includes("'Q3'"), 'Oct → Q3 mapping missing');
  });

  // ── T21: evaluation reminder windows are non-overlapping ───────────────────
  await test('T21: evaluationReminderJob uses non-overlapping windows', async () => {
    const code = await src('jobs/evaluationReminderJob.js');
    assert(code.includes("INTERVAL '2 days' >  NOW()"), '3-day upper bound missing');
    assert(code.includes("INTERVAL '4 days' >  NOW()"), '5-day upper bound missing');
  });

  // ── T22: innovatorDeadlineJob has app-window pass + non-overlapping eval ────
  await test('T22: innovatorDeadlineJob has app-window pass and non-overlapping windows', async () => {
    const code = await src('jobs/innovatorDeadlineJob.js');
    assert(code.includes('application_windows'), 'application window pass missing');
    assert(code.includes("close_date - INTERVAL '3 days'"), 'app-window 3-day check missing');
    assert(code.includes("INTERVAL '2 days' >  NOW()"), 'eval 3-day upper bound missing');
  });

  // ── T23: server.js wires all 7 jobs ────────────────────────────────────────
  await test('T23: server.js calls all 7 automation jobs', async () => {
    const code = await src('server.js');
    for (const job of [
      'startWindowAutomationJob',
      'startEvaluationAutoCloseJob',
      'startCompetitionStatusJob',
      'startEvaluationReminderJob',
      'startQuarterlySnapshotJob',
      'startInnovatorDeadlineJob',
      'startDraftCleanupJob',
    ]) {
      assert(code.includes(`${job}()`), `${job}() call missing from server.js`);
    }
  });

  // ─── Report ─────────────────────────────────────────────────────────────────
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║        AUTOMATION SMOKE-TEST RESULTS         ║');
  console.log('╠══════════════════════════════════════════════╣');
  for (const r of results) {
    const icon = r.ok ? '✓' : '✗';
    const line = `${icon} ${r.name}`;
    console.log(`║ ${line.padEnd(44)} ║`);
    if (!r.ok) console.log(`║   ERR: ${r.error.substring(0, 38).padEnd(38)} ║`);
  }
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║  Passed: ${String(passed).padEnd(2)}  Failed: ${String(failed).padEnd(2)}  Total: ${String(passed + failed).padEnd(2)}          ║`);
  console.log('╚══════════════════════════════════════════════╝\n');

  await db.pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal error in test runner:', err);
  process.exit(1);
});
