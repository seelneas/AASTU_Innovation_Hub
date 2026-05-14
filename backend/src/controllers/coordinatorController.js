const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');

const STAGE_LABELS = {
  2: 'Prototype / MVP',
  3: 'Competition',
  4: 'Incubation',
  5: 'Proposal & Budget',
  6: 'Business Stage',
  7: 'Exit / Graduated',
};

const STAGE_STATUS = {
  2: 'prototyping',
  3: 'competition_ready',
  4: 'incubating',
  5: 'proposal_review',
  6: 'business',
  7: 'graduated',
};

/**
 * GET /api/v1/coordinator/dashboard-stats
 */
exports.getDashboardStats = async (req, res) => {
  try {
    const statsQuery = await db.query(`
      SELECT
        COUNT(*)                                         AS total_startups,
        COUNT(*) FILTER (WHERE pipeline_stage = 2)      AS stage_prototyping,
        COUNT(*) FILTER (WHERE pipeline_stage = 3)      AS stage_competition,
        COUNT(*) FILTER (WHERE pipeline_stage = 5)      AS stage_proposal,
        COUNT(*) FILTER (WHERE pipeline_stage = 4)      AS stage_incubating,
        COUNT(*) FILTER (WHERE pipeline_stage = 6)      AS stage_business,
        COUNT(*) FILTER (WHERE pipeline_stage = 7)      AS stage_graduated
      FROM startups
    `);

    const pendingBudgets = await db.query(`
      SELECT COUNT(*) AS pending_budgets
      FROM budget_requests
      WHERE status = 'pending'
    `);

    const activeComps = await db.query(`
      SELECT COUNT(*) AS active_competitions
      FROM competitions
      WHERE status IN ('upcoming', 'active')
    `);

    const profitTotal = await db.query(`
      SELECT COALESCE(SUM(university_share), 0) AS total_profit_share
      FROM profit_reports
    `);

    const recentActivity = await db.query(`
      SELECT s.id, s.name, s.founder_name, s.pipeline_stage, s.pipeline_status, s.updated_at
      FROM startups s
      ORDER BY s.updated_at DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        stats: {
          ...statsQuery.rows[0],
          pending_budgets: parseInt(pendingBudgets.rows[0].pending_budgets),
          active_competitions: parseInt(activeComps.rows[0].active_competitions),
          total_profit_share: parseFloat(profitTotal.rows[0].total_profit_share),
        },
        recent_activity: recentActivity.rows,
      },
    });
  } catch (err) {
    console.error('Coordinator dashboard stats error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch dashboard stats.' } });
  }
};

/**
 * GET /api/v1/coordinator/pipeline
 * Unified view of all startups (stages 2-7) + pending/assessed innovation_applications (stages 0-1)
 */
exports.getPipeline = async (req, res) => {
  try {
    const { stage, search, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Stage 2-7: from startups table
    let startupsWhere = 'WHERE 1=1';
    const params = [];

    if (stage && stage !== 'all' && parseInt(stage) >= 2) {
      params.push(parseInt(stage));
      startupsWhere += ` AND s.pipeline_stage = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      startupsWhere += ` AND (s.name ILIKE $${params.length} OR s.founder_name ILIKE $${params.length})`;
    }

    const startupsResult = await db.query(`
      SELECT
        s.id, s.name, s.founder_name, s.department, s.email,
        s.pipeline_stage, s.pipeline_status, s.is_competition_winner,
        s.advisor_id,
        u.full_name AS advisor_name,
        s.budget_requested, s.budget_approved, s.profit_share_total,
        s.notes, s.created_at, s.updated_at,
        'startup' AS record_type
      FROM startups s
      LEFT JOIN users u ON s.advisor_id = u.id
      ${startupsWhere}
      ORDER BY s.updated_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, parseInt(limit), offset]);

    // Stage 0-1: innovation_applications that are submitted/under_review/approved
    // but have no corresponding startup yet
    const appsResult = await db.query(`
      SELECT
        a.id, a.project_title AS name, a.full_name AS founder_name,
        a.department, a.email_address AS email,
        CASE
          WHEN a.status IN ('submitted', 'under_review') THEN 0
          WHEN a.status = 'approved' THEN 1
          ELSE 0
        END AS pipeline_stage,
        a.status AS pipeline_status,
        false AS is_competition_winner,
        NULL::uuid AS advisor_id, NULL AS advisor_name,
        NULL::numeric AS budget_requested,
        NULL::numeric AS budget_approved,
        0::numeric AS profit_share_total,
        a.reviewer_notes AS notes,
        a.created_at, a.updated_at,
        'application' AS record_type
      FROM innovation_applications a
      WHERE a.status IN ('submitted', 'under_review', 'approved')
        AND NOT EXISTS (SELECT 1 FROM startups s WHERE s.application_id = a.id)
        ${stage && stage !== 'all' && parseInt(stage) < 2
            ? `AND CASE WHEN a.status IN ('submitted','under_review') THEN 0 ELSE 1 END = ${parseInt(stage)}`
            : stage && stage !== 'all' ? 'AND 1=0' : ''}
        ${search ? `AND (a.project_title ILIKE $1 OR a.full_name ILIKE $1)` : ''}
      ORDER BY a.updated_at DESC
    `, search ? [`%${search}%`] : []);

    const combined = [...startupsResult.rows, ...appsResult.rows]
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

    res.json({
      success: true,
      data: combined,
      total: combined.length,
    });
  } catch (err) {
    console.error('Get pipeline error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch pipeline.' } });
  }
};

/**
 * POST /api/v1/coordinator/startups
 * Promote an approved innovation_application to a startup (Stage 2)
 */
exports.createStartup = async (req, res) => {
  try {
    const { application_id } = req.body;
    if (!application_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'application_id is required.' } });
    }

    const app = await db.query(
      `SELECT a.*, u.email FROM innovation_applications a JOIN users u ON a.user_id = u.id WHERE a.id = $1 AND a.status = 'approved'`,
      [application_id]
    );
    if (app.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Approved application not found.' } });
    }

    const existing = await db.query('SELECT id FROM startups WHERE application_id = $1', [application_id]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'A startup already exists for this application.' } });
    }

    const a = app.rows[0];
    const result = await db.query(
      `INSERT INTO startups (user_id, application_id, name, founder_name, department, email, pipeline_stage, pipeline_status)
       VALUES ($1, $2, $3, $4, $5, $6, 2, 'prototyping') RETURNING *`,
      [a.user_id, application_id, a.project_title, a.full_name, a.department, a.email]
    );

    await createNotificationInternal(
      a.user_id, 'success',
      'Advanced to Prototype Stage',
      `Your project "${a.project_title}" has been approved for the prototype phase. Lab access and mentorship support are now available.`,
      '/dashboard/innovator'
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create startup error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create startup.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/startups/:id/advance
 * Advance startup to next pipeline stage
 */
exports.advanceStage = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const startup = await db.query('SELECT * FROM startups WHERE id = $1', [id]);
    if (startup.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    const current = startup.rows[0];
    if (current.pipeline_stage >= 7) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Startup is already at the final stage.' } });
    }

    const nextStage = current.pipeline_stage + 1;
    const nextStatus = STAGE_STATUS[nextStage];

    const result = await db.query(
      `UPDATE startups SET pipeline_stage = $1, pipeline_status = $2, notes = COALESCE($3, notes), updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [nextStage, nextStatus, notes || null, id]
    );

    await createNotificationInternal(
      current.user_id, 'success',
      `Advanced to ${STAGE_LABELS[nextStage]}`,
      `Your startup "${current.name}" has advanced to Stage ${nextStage}: ${STAGE_LABELS[nextStage]}.`,
      '/dashboard/innovator'
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Advance stage error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to advance stage.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/startups/:id/graduate
 * Graduate a startup (Stage 7 exit)
 */
exports.graduateStartup = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const result = await db.query(
      `UPDATE startups SET pipeline_stage = 7, pipeline_status = 'graduated', notes = COALESCE($1, notes), updated_at = NOW()
       WHERE id = $2 RETURNING *`,
      [notes || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    const s = result.rows[0];
    await createNotificationInternal(
      s.user_id, 'success',
      'Congratulations — Startup Graduated!',
      `"${s.name}" has successfully completed the AASTU incubation program and graduated.`,
      '/dashboard/innovator'
    );

    res.json({ success: true, data: s });
  } catch (err) {
    console.error('Graduate startup error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to graduate startup.' } });
  }
};

/**
 * GET /api/v1/coordinator/competitions
 */
exports.getCompetitions = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        c.*,
        COUNT(cp.id)                        AS participant_count,
        COUNT(cp.id) FILTER (WHERE cp.is_winner) AS winner_count
      FROM competitions c
      LEFT JOIN competition_participants cp ON cp.competition_id = c.id
      GROUP BY c.id
      ORDER BY c.date DESC
    `);

    // Attach participant list per competition
    const competitionIds = result.rows.map(r => r.id);
    let participants = [];
    if (competitionIds.length > 0) {
      const pResult = await db.query(`
        SELECT cp.competition_id, cp.startup_id, cp.is_winner, s.name AS startup_name, s.founder_name
        FROM competition_participants cp
        JOIN startups s ON cp.startup_id = s.id
        WHERE cp.competition_id = ANY($1)
      `, [competitionIds]);
      participants = pResult.rows;
    }

    const data = result.rows.map(c => ({
      ...c,
      participant_count: parseInt(c.participant_count),
      winner_count: parseInt(c.winner_count),
      participants: participants.filter(p => p.competition_id === c.id),
    }));

    res.json({ success: true, data });
  } catch (err) {
    console.error('Get competitions error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch competitions.' } });
  }
};

/**
 * POST /api/v1/coordinator/competitions
 */
exports.createCompetition = async (req, res) => {
  try {
    const { name, description, date, max_winners } = req.body;
    const coordinatorId = req.user.id;

    if (!name || !date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'name and date are required.' } });
    }

    const result = await db.query(
      `INSERT INTO competitions (name, description, date, max_winners, status, created_by)
       VALUES ($1, $2, $3, $4, 'upcoming', $5) RETURNING *`,
      [name, description || null, date, max_winners || 3, coordinatorId]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create competition error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create competition.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/competitions/:id/add-participant
 * Register a startup as a competition participant
 */
exports.addParticipant = async (req, res) => {
  try {
    const { id } = req.params;
    const { startup_id } = req.body;

    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }

    const result = await db.query(
      `INSERT INTO competition_participants (competition_id, startup_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING *`,
      [id, startup_id]
    );

    res.json({ success: true, data: result.rows[0] || null });
  } catch (err) {
    console.error('Add participant error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to add participant.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/competitions/:id/select-winners
 * Body: { winner_ids: [startup_id, ...] }
 */
exports.selectWinners = async (req, res) => {
  try {
    const { id } = req.params;
    const { winner_ids } = req.body;

    if (!Array.isArray(winner_ids) || winner_ids.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'winner_ids array is required.' } });
    }

    const comp = await db.query('SELECT * FROM competitions WHERE id = $1', [id]);
    if (comp.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Competition not found.' } });
    }
    if (winner_ids.length > comp.rows[0].max_winners) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Cannot select more than ${comp.rows[0].max_winners} winners.` } });
    }

    // Reset previous winners for this competition
    await db.query('UPDATE competition_participants SET is_winner = false WHERE competition_id = $1', [id]);

    // Mark winners in participants table
    await db.query(
      `UPDATE competition_participants SET is_winner = true WHERE competition_id = $1 AND startup_id = ANY($2)`,
      [id, winner_ids]
    );

    // Advance winning startups to Stage 4: Incubation
    await db.query(
      `UPDATE startups SET is_competition_winner = true, pipeline_stage = 4, pipeline_status = 'incubating', updated_at = NOW()
       WHERE id = ANY($1)`,
      [winner_ids]
    );

    // Mark competition as completed with winners selected
    await db.query(
      `UPDATE competitions SET winners_selected = true, status = 'completed', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    // Auto-create incubation document stubs and notify each winner
    const winners = await db.query(
      'SELECT id, user_id, name FROM startups WHERE id = ANY($1)', [winner_ids]
    );
    const DOC_TYPES = ['detailed_proposal', 'agreement_letter', 'budget_list'];
    for (const w of winners.rows) {
      for (const docType of DOC_TYPES) {
        await db.query(
          `INSERT INTO incubation_documents (startup_id, doc_type, form_data)
           VALUES ($1, $2, '{}')
           ON CONFLICT (startup_id, doc_type) DO NOTHING`,
          [w.id, docType]
        );
      }

      await createNotificationInternal(
        w.user_id, 'success',
        "You've Advanced to Incubation (Stage 4)!",
        `Congratulations! Your startup "${w.name}" has been selected as a winner of "${comp.rows[0].name}" and advanced to Stage 4: Incubation. Your document stubs are ready — start filling them in.`,
        '/dashboard/innovator?tab=incubation'
      );
    }

    res.json({ success: true, message: 'Winners selected successfully.' });
  } catch (err) {
    console.error('Select winners error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to select winners.' } });
  }
};

/**
 * GET /api/v1/coordinator/proposals
 * Startups in proposal_review stage with their budget requests
 */
exports.getProposals = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        s.id, s.name, s.founder_name, s.department, s.email,
        s.pipeline_stage, s.pipeline_status, s.budget_requested, s.budget_approved,
        s.notes, s.updated_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id',          br.id,
              'amount',      br.amount,
              'category',    br.category,
              'description', br.description,
              'status',      br.status,
              'requested_at',br.requested_at,
              'coordinator_forwarded_at', br.coordinator_forwarded_at
            ) ORDER BY br.requested_at DESC
          ) FILTER (WHERE br.id IS NOT NULL),
          '[]'
        ) AS budget_requests
      FROM startups s
      LEFT JOIN budget_requests br ON br.startup_id = s.id
      WHERE s.pipeline_stage = 5
      GROUP BY s.id
      ORDER BY s.updated_at DESC
    `);

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get proposals error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch proposals.' } });
  }
};

/**
 * POST /api/v1/coordinator/budget-requests
 * Create a budget request for a startup
 */
exports.createBudgetRequest = async (req, res) => {
  try {
    const { startup_id, amount, category, description } = req.body;

    if (!startup_id || !amount || !category) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id, amount, and category are required.' } });
    }

    const result = await db.query(
      `INSERT INTO budget_requests (startup_id, amount, category, description)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [startup_id, amount, category, description || null]
    );

    // Update startup's budget_requested
    await db.query(
      'UPDATE startups SET budget_requested = $1, updated_at = NOW() WHERE id = $2',
      [amount, startup_id]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create budget request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create budget request.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/budget-requests/:id/forward
 * Forward budget request to UIL (≤100k) or VP (>100k)
 */
exports.forwardBudgetRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { coordinator_notes } = req.body;

    const br = await db.query('SELECT * FROM budget_requests WHERE id = $1', [id]);
    if (br.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Budget request not found.' } });
    }

    const { amount, startup_id } = br.rows[0];
    const newStatus = amount <= 100000 ? 'forwarded_uil' : 'forwarded_vp';
    const approverRole = amount <= 100000 ? 'UIL' : 'VP';

    const result = await db.query(
      `UPDATE budget_requests
       SET status = $1, coordinator_notes = $2, coordinator_forwarded_at = NOW(), updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [newStatus, coordinator_notes || null, id]
    );

    // Find the approver(s) and notify them
    const approvers = await db.query('SELECT id FROM users WHERE role = $1', [approverRole]);
    const startup = await db.query('SELECT name FROM startups WHERE id = $1', [startup_id]);
    const startupName = startup.rows[0]?.name || 'a startup';

    for (const approver of approvers.rows) {
      await createNotificationInternal(
        approver.id, 'warning',
        'Budget Approval Required',
        `A budget request of ${parseFloat(amount).toLocaleString()} ETB for "${startupName}" requires your approval.`,
        `/dashboard/${approverRole.toLowerCase()}?tab=budgets`
      );
    }

    res.json({ success: true, data: result.rows[0], forwarded_to: approverRole });
  } catch (err) {
    console.error('Forward budget request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to forward budget request.' } });
  }
};

/**
 * GET /api/v1/coordinator/advisors
 * All advisors with their assigned startup count
 */
exports.getAdvisors = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        u.id, u.full_name, u.email, u.department,
        COUNT(s.id) AS assigned_startups,
        COALESCE(
          json_agg(
            json_build_object('id', s.id, 'name', s.name, 'pipeline_stage', s.pipeline_stage)
          ) FILTER (WHERE s.id IS NOT NULL),
          '[]'
        ) AS startups
      FROM users u
      LEFT JOIN startups s ON s.advisor_id = u.id
      WHERE u.role = 'ADV'
      GROUP BY u.id
      ORDER BY u.full_name
    `);

    res.json({ success: true, data: result.rows.map(r => ({ ...r, assigned_startups: parseInt(r.assigned_startups) })) });
  } catch (err) {
    console.error('Get advisors error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch advisors.' } });
  }
};

/**
 * POST /api/v1/coordinator/advisors/assign
 * Assign an advisor to a startup
 */
exports.assignAdvisor = async (req, res) => {
  try {
    const { startup_id, advisor_id } = req.body;

    if (!startup_id || !advisor_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id and advisor_id are required.' } });
    }

    const advisor = await db.query('SELECT id, full_name, role FROM users WHERE id = $1 AND role = $2', [advisor_id, 'ADV']);
    if (advisor.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Advisor not found.' } });
    }

    const result = await db.query(
      'UPDATE startups SET advisor_id = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [advisor_id, startup_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    const startup = result.rows[0];

    // Notify innovator
    await createNotificationInternal(
      startup.user_id, 'info',
      'Advisor Assigned',
      `${advisor.rows[0].full_name} has been assigned as your advisor for "${startup.name}".`,
      '/dashboard/innovator'
    );

    // Notify advisor
    await createNotificationInternal(
      advisor_id, 'info',
      'New Startup Assigned',
      `You have been assigned to advise "${startup.name}". Please review the project details.`,
      '/dashboard/advisor'
    );

    res.json({ success: true, data: startup });
  } catch (err) {
    console.error('Assign advisor error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to assign advisor.' } });
  }
};

/**
 * POST /api/v1/coordinator/advisors/unassign
 */
exports.unassignAdvisor = async (req, res) => {
  try {
    const { startup_id } = req.body;
    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }

    const result = await db.query(
      'UPDATE startups SET advisor_id = NULL, updated_at = NOW() WHERE id = $1 RETURNING *',
      [startup_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Unassign advisor error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to unassign advisor.' } });
  }
};

/**
 * GET /api/v1/coordinator/profit-reports
 */
exports.getProfitReports = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        pr.*,
        s.name  AS startup_name,
        s.founder_name,
        s.pipeline_stage,
        u.full_name AS submitted_by_name
      FROM profit_reports pr
      JOIN startups s ON pr.startup_id = s.id
      LEFT JOIN users u ON pr.submitted_by = u.id
      ORDER BY pr.year DESC, pr.quarter DESC, pr.submitted_at DESC
    `);

    const totals = await db.query(`
      SELECT
        COALESCE(SUM(revenue), 0)          AS total_revenue,
        COALESCE(SUM(profit), 0)           AS total_profit,
        COALESCE(SUM(university_share), 0) AS total_university_share
      FROM profit_reports
    `);

    res.json({ success: true, data: result.rows, totals: totals.rows[0] });
  } catch (err) {
    console.error('Get profit reports error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch profit reports.' } });
  }
};

// ─── Application Window Management ───────────────────────────────────────────

/**
 * GET /api/v1/coordinator/application-window
 */
exports.getApplicationWindow = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT aw.*, u.full_name AS created_by_name,
              (SELECT COUNT(*) FROM innovation_applications
               WHERE status != 'draft' AND created_at >= aw.open_date) AS submission_count
       FROM application_windows aw
       LEFT JOIN users u ON aw.created_by = u.id
       ORDER BY aw.created_at DESC
       LIMIT 1`
    );
    res.json({ success: true, data: result.rows[0] || null });
  } catch (err) {
    console.error('Get application window error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch application window.' } });
  }
};

/**
 * POST /api/v1/coordinator/application-window
 * Body: { open_date, close_date?, max_projects? }
 */
exports.createApplicationWindow = async (req, res) => {
  try {
    const { open_date, close_date, max_projects } = req.body;
    const coordinatorId = req.user.id;

    if (!open_date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'open_date is required.' } });
    }

    // Deactivate any currently active window
    await db.query(`UPDATE application_windows SET is_active = FALSE WHERE is_active = TRUE`);

    const result = await db.query(
      `INSERT INTO application_windows (open_date, close_date, max_projects, is_active, created_by)
       VALUES ($1, $2, $3, TRUE, $4)
       RETURNING *`,
      [open_date, close_date || null, max_projects || null, coordinatorId]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create application window error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create application window.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/application-window/close
 * Manually closes the active window
 */
exports.closeApplicationWindow = async (req, res) => {
  try {
    const result = await db.query(
      `UPDATE application_windows SET is_active = FALSE, close_date = NOW(), updated_at = NOW()
       WHERE is_active = TRUE
       RETURNING *`
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No active application window found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Close application window error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to close application window.' } });
  }
};

// ─── Mentor Assignments ───────────────────────────────────────────────────────

/**
 * GET /api/v1/coordinator/mentor-assignments
 * Lists all applications with their assigned mentor and that mentor's current load
 */
exports.getMentorAssignments = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        a.id AS application_id,
        a.project_title,
        a.full_name AS applicant_name,
        a.department,
        a.status AS application_status,
        a.resubmission_count,
        a.created_at AS submitted_at,
        ma.id AS assignment_id,
        ma.mentor_id,
        ma.assigned_at,
        ma.assigned_by,
        m.full_name AS mentor_name,
        m.email AS mentor_email,
        m.department AS mentor_department,
        (SELECT COUNT(*) FROM mentor_assignments ma2 WHERE ma2.mentor_id = ma.mentor_id AND ma2.is_active = TRUE) AS mentor_load
      FROM innovation_applications a
      LEFT JOIN mentor_assignments ma ON a.id = ma.application_id AND ma.is_active = TRUE
      LEFT JOIN users m ON ma.mentor_id = m.id
      WHERE a.status != 'draft'
      ORDER BY a.created_at DESC
    `);

    // Also return all mentors for the reassign picker
    const mentors = await db.query(`
      SELECT u.id, u.full_name, u.email, u.department,
             COUNT(ma.id) AS current_load
      FROM users u
      LEFT JOIN mentor_assignments ma ON u.id = ma.mentor_id AND ma.is_active = TRUE
      WHERE u.role = 'MTR'
      GROUP BY u.id, u.full_name, u.email, u.department
      ORDER BY current_load ASC, u.full_name ASC
    `);

    res.json({ success: true, data: result.rows, mentors: mentors.rows });
  } catch (err) {
    console.error('Get mentor assignments error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch mentor assignments.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/mentor-assignments/:applicationId
 * Coordinator manually reassigns a mentor
 * Body: { mentor_id }
 */
exports.reassignMentor = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { mentor_id } = req.body;
    const coordinatorId = req.user.id;

    if (!mentor_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'mentor_id is required.' } });
    }

    const mentorCheck = await db.query(`SELECT id, full_name FROM users WHERE id = $1 AND role = 'MTR'`, [mentor_id]);
    if (mentorCheck.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Mentor not found.' } });
    }

    const mentor = mentorCheck.rows[0];

    // Upsert: one row per application (UNIQUE constraint on application_id)
    await db.query(
      `INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (application_id)
       DO UPDATE SET mentor_id = EXCLUDED.mentor_id,
                     assigned_by = EXCLUDED.assigned_by,
                     is_active = TRUE,
                     assigned_at = NOW()`,
      [applicationId, mentor_id, coordinatorId]
    );

    // Update denormalized field
    await db.query(
      `UPDATE innovation_applications SET assigned_mentor_id = $1 WHERE id = $2`,
      [mentor_id, applicationId]
    );

    // Fetch application for notification
    const app = await db.query(`SELECT project_title, user_id FROM innovation_applications WHERE id = $1`, [applicationId]);
    if (app.rows.length > 0) {
      const { project_title, user_id } = app.rows[0];
      await createNotificationInternal(
        mentor_id, 'info',
        'Application Assigned to You',
        `You have been assigned to review "${project_title}".`,
        '/dashboard/mentor'
      );
      await createNotificationInternal(
        user_id, 'info',
        'Mentor Reassigned',
        `${mentor.full_name} is now assigned as your reviewer for "${project_title}".`,
        '/dashboard/innovator'
      );
    }

    res.json({ success: true, message: 'Mentor reassigned successfully.' });
  } catch (err) {
    console.error('Reassign mentor error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to reassign mentor.' } });
  }
};
