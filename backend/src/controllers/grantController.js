const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');
const { mentorWorkspaceLink } = require('../utils/mentorNotificationLinks');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PENDING_STATUSES = ['pending', 'pending_uil', 'pending_vp'];
const EVIDENCE_BLOCKED_STATUSES = ['awaiting_evidence', 'evidence_pending'];

/**
 * GET /api/v1/grants/startup-profile/:startupId
 * Full startup profile for VP/UIL to review before approving a budget request.
 */
exports.getStartupProfile = async (req, res) => {
  try {
    const { startupId } = req.params;

    const result = await db.query(
      `SELECT
         s.id, s.name, s.founder_name, s.department, s.email,
         s.pipeline_stage, s.pipeline_status, s.is_competition_winner,
         s.budget_requested, s.budget_approved, s.grant_total, s.grant_used,
         s.profit_share_total, s.notes, s.created_at, s.updated_at,
         u.full_name AS advisor_name, u.email AS advisor_email
       FROM startups s
       LEFT JOIN users u ON s.advisor_id = u.id
       WHERE s.id = $1`,
      [startupId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    const grantHistory = await db.query(
      `SELECT gr.id, gr.amount, gr.purpose, gr.status, gr.created_at, gr.approved_at,
              gr.approver_notes, u.full_name AS approver_name
       FROM grant_requests gr
       LEFT JOIN users u ON u.id = gr.approver_id
       WHERE gr.startup_id = $1
       ORDER BY gr.created_at DESC
       LIMIT 10`,
      [startupId]
    );

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        grant_history: grantHistory.rows,
      },
    });
  } catch (err) {
    console.error('Get startup profile error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch startup profile.' } });
  }
};

/**
 * GET /api/v1/grants/:startupId
 * All grant requests + remaining balance for a startup.
 */
exports.getGrants = async (req, res) => {
  try {
    const { startupId } = req.params;

    const startupRow = await db.query(
      `SELECT id, name, grant_total, grant_used, user_id FROM startups WHERE id = $1`,
      [startupId]
    );
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }
    const startup = startupRow.rows[0];

    const role = req.user.role;
    if (role === 'STU' && startup.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const requests = await db.query(
      `SELECT gr.*, u.full_name AS requested_by_name, a.full_name AS approver_name
       FROM grant_requests gr
       JOIN users u ON u.id = gr.requested_by
       LEFT JOIN users a ON a.id = gr.approver_id
       WHERE gr.startup_id = $1
       ORDER BY gr.created_at DESC`,
      [startupId]
    );

    const grantTotal = parseFloat(startup.grant_total || 500000);
    const grantUsed = parseFloat(startup.grant_used || 0);

    res.json({
      success: true,
      data: {
        startup_id: startupId,
        grant_total: grantTotal,
        grant_used: grantUsed,
        grant_remaining: grantTotal - grantUsed,
        requests: requests.rows,
      },
    });
  } catch (err) {
    console.error('Get grants error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch grants.' } });
  }
};

/**
 * POST /api/v1/grants/:startupId/request
 * Innovator creates a grant request.
 * Enforces: 500k cap, no duplicate pending, evidence cleared for prior approved grant,
 * all 3 incubation docs approved.
 */
exports.createGrantRequest = async (req, res) => {
  try {
    const { startupId } = req.params;
    const { amount, purpose, budget_breakdown } = req.body;

    if (!amount || !purpose) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'amount and purpose are required.' } });
    }

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'amount must be a positive number.' } });
    }

    const startupRow = await db.query(
      `SELECT id, name, grant_total, grant_used, user_id, is_competition_winner FROM startups WHERE id = $1`,
      [startupId]
    );
    if (startupRow.rows.length === 0 || startupRow.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }
    const startup = startupRow.rows[0];

    if (!startup.is_competition_winner) {
      return res.status(403).json({ success: false, error: { code: 'WINNERS_ONLY', message: 'Grant requests are available to competition winners only.' } });
    }

    // Rule 1/2: enforce 500k cap and remaining balance
    const grantTotal = parseFloat(startup.grant_total || 500000);
    const grantUsed = parseFloat(startup.grant_used || 0);
    const remaining = grantTotal - grantUsed;

    if (amt > grantTotal) {
      return res.status(400).json({ success: false, error: { code: 'EXCEEDS_LIMIT', message: `Initial grant request cannot exceed ${grantTotal.toLocaleString()} ETB.` } });
    }
    if (amt > remaining) {
      return res.status(400).json({ success: false, error: { code: 'EXCEEDS_BALANCE', message: `Amount exceeds remaining grant balance of ${remaining.toLocaleString()} ETB.` } });
    }

    // Rule 9: block duplicate pending requests
    const dupCheck = await db.query(
      `SELECT id FROM grant_requests WHERE startup_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [startupId, PENDING_STATUSES]
    );
    if (dupCheck.rows.length > 0) {
      return res.status(400).json({ success: false, error: { code: 'DUPLICATE_PENDING', message: 'You already have a pending grant request. Please wait for it to be processed.' } });
    }

    // Rule 8: block if previous approved grant has not had evidence verified
    const evidenceBlock = await db.query(
      `SELECT id FROM grant_requests WHERE startup_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [startupId, EVIDENCE_BLOCKED_STATUSES]
    );
    if (evidenceBlock.rows.length > 0) {
      return res.status(400).json({ success: false, error: { code: 'EVIDENCE_REQUIRED', message: 'Your previous approved grant requires evidence submission and mentor approval before requesting another grant.' } });
    }

    // All 3 incubation docs must be approved
    const docsRow = await db.query(
      `SELECT COUNT(*) AS approved_count FROM incubation_documents
       WHERE startup_id = $1 AND status IN ('approved', 'mentor_approved')`,
      [startupId]
    );
    if (parseInt(docsRow.rows[0].approved_count) < 3) {
      return res.status(400).json({ success: false, error: { code: 'DOCS_REQUIRED', message: 'All 3 incubation documents must be approved before requesting a grant.' } });
    }

    // Route: ≤100k → UIL, >100k → VP (auto-forward, no coordinator middleman)
    const autoStatus = amt <= 100000 ? 'pending_uil' : 'pending_vp';
    const targetRole  = amt <= 100000 ? 'UIL' : 'VP';

    const result = await db.query(
      `INSERT INTO grant_requests
         (startup_id, requested_by, amount, purpose, budget_breakdown, status, coordinator_forwarded_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
      [startupId, req.user.id, amt, purpose, budget_breakdown ? JSON.stringify(budget_breakdown) : null, autoStatus]
    );

    // Notify the approver (UIL or VP)
    const approverRow = await db.query(`SELECT id FROM users WHERE role = $1 LIMIT 1`, [targetRole]);
    if (approverRow.rows.length > 0) {
      await createNotificationInternal(
        approverRow.rows[0].id, 'info',
        'Grant Request Awaiting Your Approval',
        `"${startup.name}" submitted a grant request for ${amt.toLocaleString()} ETB. All incubation documents are approved — please review and approve.`,
        `/dashboard/${targetRole.toLowerCase()}?tab=budgets`
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create grant request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create grant request.' } });
  }
};

/**
 * PATCH /api/v1/grants/:id/forward
 * Coordinator forwards to UIL (≤100k) or VP (>100k).
 * Rule 4/5: routing logic.
 */
exports.forwardGrant = async (req, res) => {
  try {
    const { id } = req.params;

    const grantRow = await db.query(
      `SELECT gr.*, s.name AS startup_name
       FROM grant_requests gr JOIN startups s ON s.id = gr.startup_id
       WHERE gr.id = $1`,
      [id]
    );
    if (grantRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Grant request not found.' } });
    }
    const grant = grantRow.rows[0];

    if (grant.status !== 'pending') {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Only pending requests can be forwarded.' } });
    }

    const newStatus = parseFloat(grant.amount) <= 100000 ? 'pending_uil' : 'pending_vp';
    const targetRole = parseFloat(grant.amount) <= 100000 ? 'UIL' : 'VP';

    const result = await db.query(
      `UPDATE grant_requests SET status = $1, coordinator_forwarded_at = NOW()
       WHERE id = $2 RETURNING *`,
      [newStatus, id]
    );

    const approverRow = await db.query(`SELECT id FROM users WHERE role = $1 LIMIT 1`, [targetRole]);
    if (approverRow.rows.length > 0) {
      await createNotificationInternal(
        approverRow.rows[0].id, 'info',
        'Grant Request Forwarded to You',
        `A grant of ${parseFloat(grant.amount).toLocaleString()} ETB from "${grant.startup_name}" awaits your approval.`,
        `/dashboard/${targetRole.toLowerCase()}?tab=budgets`
      );
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Forward grant error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to forward grant.' } });
  }
};

/**
 * PATCH /api/v1/grants/:id/approve
 * UIL or VP approves/rejects.
 * Rule 6/7: role-gated, updates status, notifies innovator + advisor.
 * On approval: status → awaiting_evidence, grant_used updated.
 */
exports.approveGrant = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, approver_notes } = req.body;
    const role = req.user.role;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be "approved" or "rejected".' } });
    }

    const grantRow = await db.query(
      `SELECT gr.*, s.name AS startup_name, s.user_id AS innovator_id,
              s.grant_used, ac.advisor_id
       FROM grant_requests gr
       JOIN startups s ON s.id = gr.startup_id
       LEFT JOIN advisor_connections ac ON ac.id = s.advisor_connection_id
       WHERE gr.id = $1`,
      [id]
    );
    if (grantRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Grant request not found.' } });
    }
    const grant = grantRow.rows[0];

    // Rule 6: role-based status gate
    if (role === 'UIL' && grant.status !== 'pending_uil') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'This request is not pending UIL approval.' } });
    }
    if (role === 'VP' && grant.status !== 'pending_vp') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'This request is not pending VP approval.' } });
    }

    // Map client action to DB state: approved → awaiting_evidence
    const dbStatus = status === 'approved' ? 'awaiting_evidence' : 'rejected';

    const approvedAt = dbStatus === 'awaiting_evidence' ? new Date() : null;
    const result = await db.query(
      `UPDATE grant_requests
       SET status = $1,
           approver_id = $2,
           approver_notes = $3,
           approved_at = $4
       WHERE id = $5
       RETURNING *`,
      [dbStatus, req.user.id, approver_notes || null, approvedAt, id]
    );

    // Rule 7: update grant_used on approval
    if (status === 'approved') {
      await db.query(
        `UPDATE startups SET grant_used = COALESCE(grant_used, 0) + $1 WHERE id = $2`,
        [parseFloat(grant.amount), grant.startup_id]
      );
    }

    // Rule 7: notify innovator and advisor with role-specific messages
    const amt = parseFloat(grant.amount).toLocaleString();
    if (status === 'approved') {
      // Innovator: told their funds are with the advisor
      await createNotificationInternal(
        grant.innovator_id, 'success',
        'Grant Approved — Funds With Your Advisor',
        `Your grant of ${amt} ETB for "${grant.startup_name}" has been approved. The funds are now with your advisor, who will disburse them to you.`,
        '/dashboard/innovator?tab=incubation'
      );
      // Advisor: told to disburse funds to the innovator
      if (grant.advisor_id) {
        await createNotificationInternal(
          grant.advisor_id, 'info',
          'Grant Approved — Please Disburse Funds',
          `The grant of ${amt} ETB for "${grant.startup_name}" has been approved by ${role}. Please disburse the funds to the innovator.`,
          '/dashboard/advisor'
        );
      }
    } else {
      // Rejection: notify innovator only (advisor doesn't need to act)
      await createNotificationInternal(
        grant.innovator_id, 'error',
        'Grant Request Rejected',
        `Your grant request of ${amt} ETB was rejected. ${approver_notes || ''}`.trim(),
        '/dashboard/innovator?tab=incubation'
      );
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Approve grant error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to process grant approval.' } });
  }
};

/**
 * GET /api/v1/grants/pending
 * UIL or VP: see grants forwarded to them.
 */
exports.getPendingForApprover = async (req, res) => {
  try {
    const role = req.user.role;
    const statusFilter = role === 'UIL' ? 'pending_uil' : 'pending_vp';

    const result = await db.query(
      `SELECT gr.*, s.name AS startup_name, s.department,
              u.full_name AS requested_by_name
       FROM grant_requests gr
       JOIN startups s ON s.id = gr.startup_id
       JOIN users u ON u.id = gr.requested_by
       WHERE gr.status = $1
       ORDER BY gr.coordinator_forwarded_at ASC`,
      [statusFilter]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get pending grants error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch pending grants.' } });
  }
};

/**
 * GET /api/v1/grants/all
 * Coordinator: all grant requests across all startups.
 */
exports.getAllGrants = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT gr.*, s.name AS startup_name, s.department,
              u.full_name AS requested_by_name, a.full_name AS approver_name
       FROM grant_requests gr
       JOIN startups s ON s.id = gr.startup_id
       JOIN users u ON u.id = gr.requested_by
       LEFT JOIN users a ON a.id = gr.approver_id
       ORDER BY gr.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get all grants error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch grants.' } });
  }
};

// ─── Grant Evidence ────────────────────────────────────────────────────────────

/**
 * POST /api/v1/grants/:requestId/evidence
 * Innovator submits evidence for an approved grant.
 * Rule 8: only allowed when grant status is awaiting_evidence.
 * Updates grant status to evidence_pending.
 */
exports.submitEvidence = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { description, evidence_type, spent_at, expense_items } = req.body;

    if (!description) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'description is required.' } });
    }

    const grantRow = await db.query(
      `SELECT gr.*, s.user_id, s.name AS startup_name FROM grant_requests gr
       JOIN startups s ON s.id = gr.startup_id
       WHERE gr.id = $1`,
      [requestId]
    );
    if (grantRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Grant request not found.' } });
    }
    const grant = grantRow.rows[0];

    if (grant.user_id !== req.user.id) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }
    if (grant.status !== 'awaiting_evidence') {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Evidence can only be submitted for approved grants awaiting evidence.' } });
    }

    // Handle uploaded files
    const files = req.files || [];
    const filePaths = files.map(f => f.path.replace(/\\/g, '/'));
    const originalNames = files.map(f => f.originalname);

    let parsedExpenseItems = [];
    if (expense_items) {
      try { parsedExpenseItems = JSON.parse(expense_items); } catch { /* ignore malformed */ }
    }

    const evidenceResult = await db.query(
      `INSERT INTO grant_evidence
         (grant_request_id, startup_id, description, evidence_type, form_data,
          file_paths, original_names, spent_at, expense_items)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        requestId, grant.startup_id, description, evidence_type || 'other', '{}',
        JSON.stringify(filePaths), JSON.stringify(originalNames),
        spent_at || null, JSON.stringify(parsedExpenseItems),
      ]
    );

    await db.query(`UPDATE grant_requests SET status = 'evidence_pending' WHERE id = $1`, [requestId]);

    const mentorRow = await db.query(
      `SELECT ma.mentor_id FROM mentor_assignments ma
       JOIN innovation_applications ia ON ia.id = ma.application_id
       JOIN startups s ON s.application_id = ia.id
       WHERE s.id = $1 AND ma.is_active = TRUE LIMIT 1`,
      [grant.startup_id]
    );
    if (mentorRow.rows.length > 0) {
      await createNotificationInternal(
        mentorRow.rows[0].mentor_id, 'info',
        `Grant evidence — ${grant.startup_name}`,
        `${grant.startup_name} submitted grant evidence (${parseFloat(grant.amount).toLocaleString()} ETB). Open Grants to verify or reject.`,
        mentorWorkspaceLink(grant.startup_id, 'grants')
      );
    }

    res.status(201).json({ success: true, data: evidenceResult.rows[0] });
  } catch (err) {
    console.error('Submit evidence error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit evidence.' } });
  }
};

/**
 * GET /api/v1/grants/evidence/:evidenceId/file/:fileIndex
 * Download an uploaded evidence file.
 */
exports.downloadEvidenceFile = async (req, res) => {
  try {
    const { evidenceId, fileIndex } = req.params;
    const idx = parseInt(fileIndex, 10);

    const row = await db.query(
      `SELECT ge.file_paths, ge.original_names, ge.startup_id,
              s.user_id AS innovator_id
       FROM grant_evidence ge JOIN startups s ON s.id = ge.startup_id
       WHERE ge.id = $1`,
      [evidenceId]
    );
    if (row.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Evidence not found.' } });
    }
    const evidence = row.rows[0];
    const staffRoles = ['MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES'];
    if (!staffRoles.includes(req.user.role) && evidence.innovator_id !== req.user.id) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const filePaths = evidence.file_paths || [];
    const originalNames = evidence.original_names || [];
    if (isNaN(idx) || idx < 0 || idx >= filePaths.length) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found.' } });
    }

    const fs = require('fs');
    const absPath = require('path').resolve(filePaths[idx]);
    if (!fs.existsSync(absPath)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found on disk.' } });
    }
    res.download(absPath, originalNames[idx] || `evidence-${idx}`);
  } catch (err) {
    console.error('Download evidence file error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to download file.' } });
  }
};

/**
 * GET /api/v1/grants/:requestId/evidence
 * Fetch all evidence items for a grant request.
 */
exports.getEvidence = async (req, res) => {
  try {
    const { requestId } = req.params;
    const result = await db.query(
      `SELECT ge.*, u.full_name AS verified_by_name
       FROM grant_evidence ge
       LEFT JOIN users u ON u.id = ge.verified_by
       WHERE ge.grant_request_id = $1
       ORDER BY ge.submitted_at ASC`,
      [requestId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get evidence error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch evidence.' } });
  }
};

/**
 * PATCH /api/v1/grants/evidence/:evidenceId/verify
 * Mentor verifies or rejects evidence.
 * On verify: grant status → evidence_approved, notify innovator.
 * On reject: grant status → awaiting_evidence (re-submit required), notify innovator.
 */
exports.verifyEvidence = async (req, res) => {
  try {
    const { evidenceId } = req.params;
    const { status } = req.body;

    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be "verified" or "rejected".' } });
    }

    const evidenceRow = await db.query(
      `SELECT ge.*, gr.startup_id, s.user_id AS innovator_id, s.name AS startup_name
       FROM grant_evidence ge
       JOIN grant_requests gr ON gr.id = ge.grant_request_id
       JOIN startups s ON s.id = gr.startup_id
       WHERE ge.id = $1`,
      [evidenceId]
    );
    if (evidenceRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Evidence not found.' } });
    }
    const evidence = evidenceRow.rows[0];

    const evidenceResult = await db.query(
      `UPDATE grant_evidence
       SET status = $1, verified_by = $2, verified_at = NOW()
       WHERE id = $3 RETURNING *`,
      [status, req.user.id, evidenceId]
    );

    // Update grant request status based on mentor decision
    const newGrantStatus = status === 'verified' ? 'evidence_approved' : 'awaiting_evidence';
    await db.query(
      `UPDATE grant_requests SET status = $1 WHERE id = $2`,
      [newGrantStatus, evidence.grant_request_id]
    );

    // Notify innovator
    await createNotificationInternal(
      evidence.innovator_id,
      status === 'verified' ? 'success' : 'warning',
      status === 'verified' ? 'Evidence Approved' : 'Evidence Rejected',
      status === 'verified'
        ? 'Your grant usage evidence has been approved by your mentor. You can now request another grant.'
        : 'Your grant usage evidence was rejected by your mentor. Please resubmit with additional details.',
      '/dashboard/innovator?tab=incubation'
    );

    res.json({ success: true, data: evidenceResult.rows[0] });
  } catch (err) {
    console.error('Verify evidence error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to verify evidence.' } });
  }
};

/**
 * GET /api/v1/grants/evidence-completed
 * Mentor: verified/rejected evidence items for their assigned startups.
 */
exports.getMentorCompletedEvidence = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT ge.*, gr.amount, gr.purpose, s.name AS startup_name
       FROM grant_evidence ge
       JOIN grant_requests gr ON gr.id = ge.grant_request_id
       JOIN startups s ON s.id = ge.startup_id
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id
         AND ma.mentor_id = $1 AND ma.is_active = TRUE
       WHERE ge.status IN ('verified', 'rejected')
       ORDER BY ge.verified_at DESC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get mentor completed evidence error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch completed evidence.' } });
  }
};

/**
 * GET /api/v1/grants/evidence-queue
 * Mentor: all pending evidence items for their assigned startups.
 */
exports.getMentorEvidenceQueue = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT ge.*, gr.amount, gr.purpose, s.name AS startup_name
       FROM grant_evidence ge
       JOIN grant_requests gr ON gr.id = ge.grant_request_id
       JOIN startups s ON s.id = ge.startup_id
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id
         AND ma.mentor_id = $1 AND ma.is_active = TRUE
       WHERE ge.status = 'pending'
       ORDER BY ge.submitted_at ASC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get mentor evidence queue error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch evidence queue.' } });
  }
};
