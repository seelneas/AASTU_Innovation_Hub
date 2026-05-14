const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');

/**
 * GET /api/v1/evaluation/rubrics
 * List all rubrics (coordinator + mentor can read)
 */
exports.listRubrics = async (req, res) => {
  try {
    const { phase } = req.query;
    let query = `SELECT r.*, u.full_name AS created_by_name FROM evaluation_rubrics r LEFT JOIN users u ON r.created_by = u.id`;
    const params = [];
    if (phase) {
      params.push(phase);
      query += ` WHERE r.phase = $1`;
    }
    query += ` ORDER BY r.created_at DESC`;
    const result = await db.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List rubrics error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch rubrics.' } });
  }
};

/**
 * POST /api/v1/evaluation/rubrics
 * Create a rubric (coordinator only)
 */
exports.createRubric = async (req, res) => {
  try {
    const { name, phase, criteria } = req.body;
    const coordinatorId = req.user.id;

    if (!name || !phase || !Array.isArray(criteria) || criteria.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'name, phase, and criteria[] are required.' } });
    }

    const totalWeight = criteria.reduce((sum, c) => sum + (parseFloat(c.weight) || 0), 0);
    if (Math.abs(totalWeight - 100) > 0.01) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Criteria weights must sum to 100. Current sum: ${totalWeight}` } });
    }

    const result = await db.query(
      `INSERT INTO evaluation_rubrics (name, phase, criteria, created_by)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, phase, JSON.stringify(criteria), coordinatorId]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create rubric error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create rubric.' } });
  }
};

/**
 * GET /api/v1/evaluation/rubrics/:id
 */
exports.getRubric = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT r.*, u.full_name AS created_by_name FROM evaluation_rubrics r LEFT JOIN users u ON r.created_by = u.id WHERE r.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Rubric not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Get rubric error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch rubric.' } });
  }
};

/**
 * PATCH /api/v1/evaluation/rubrics/:id
 * Update rubric (coordinator only)
 */
exports.updateRubric = async (req, res) => {
  try {
    const { name, criteria, is_active } = req.body;
    const { id } = req.params;

    if (criteria !== undefined) {
      const totalWeight = criteria.reduce((sum, c) => sum + (parseFloat(c.weight) || 0), 0);
      if (Math.abs(totalWeight - 100) > 0.01) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Criteria weights must sum to 100. Current sum: ${totalWeight}` } });
      }
    }

    const result = await db.query(
      `UPDATE evaluation_rubrics SET
         name = COALESCE($1, name),
         criteria = COALESCE($2, criteria),
         is_active = COALESCE($3, is_active),
         updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name || null, criteria ? JSON.stringify(criteria) : null, is_active !== undefined ? is_active : null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Rubric not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update rubric error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update rubric.' } });
  }
};

/**
 * POST /api/v1/evaluation/rubrics/:id/assess
 * Mentor submits a scored assessment for a startup
 */
exports.submitAssessment = async (req, res) => {
  try {
    const { id: rubricId } = req.params;
    const { startup_id, period_label, scores, overall_comment, evaluation_period_id, progress_report_id } = req.body;
    const mentorId = req.user.id;

    if (!startup_id || !period_label || !Array.isArray(scores) || scores.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id, period_label, and scores[] are required.' } });
    }

    const rubricResult = await db.query(`SELECT criteria FROM evaluation_rubrics WHERE id = $1`, [rubricId]);
    if (rubricResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Rubric not found.' } });
    }

    const criteria = rubricResult.rows[0].criteria;
    let weightedScore = 0;
    for (const criterion of criteria) {
      const scoreEntry = scores.find(s => s.criterion_name === criterion.name);
      if (scoreEntry) {
        weightedScore += (parseFloat(scoreEntry.score) / 5) * parseFloat(criterion.weight);
      }
    }
    const normalizedScore = parseFloat((weightedScore / 20).toFixed(2));

    const result = await db.query(
      `INSERT INTO rubric_assessments
         (rubric_id, startup_id, mentor_id, period_label, scores, weighted_score, overall_comment, evaluation_period_id, progress_report_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [rubricId, startup_id, mentorId, period_label, JSON.stringify(scores), normalizedScore, overall_comment || null,
       evaluation_period_id || null, progress_report_id || null]
    );

    // Notify innovator
    const startupRow = await db.query(`SELECT s.user_id, s.name FROM startups s WHERE s.id = $1`, [startup_id]);
    if (startupRow.rows.length > 0) {
      await createNotificationInternal(
        startupRow.rows[0].user_id, 'info',
        'New Evaluation Submitted',
        `Your mentor has submitted an evaluation for "${period_label}" on your project "${startupRow.rows[0].name}".`,
        '/dashboard/innovator?tab=startup'
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Submit assessment error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit assessment.' } });
  }
};

/**
 * GET /api/v1/evaluation/my-startups
 * Returns startups assigned to the current mentor via mentor_assignments → startups.
 * Only returns startups that have actually been promoted (exist in the startups table).
 */
exports.getMyStartups = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT s.id, s.name, s.founder_name, s.department, s.pipeline_stage, s.pipeline_status
       FROM startups s
       JOIN innovation_applications a ON a.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = a.id AND ma.is_active = TRUE
       WHERE ma.mentor_id = $1
       ORDER BY s.updated_at DESC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get my startups error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch assigned startups.' } });
  }
};

/**
 * GET /api/v1/evaluation/startups/:startupId/assessments
 * All assessments for a startup (mentor, coordinator, and the startup's own innovator)
 */
exports.getAssessments = async (req, res) => {
  try {
    const { startupId } = req.params;
    const result = await db.query(
      `SELECT ra.*, r.name AS rubric_name, r.phase, u.full_name AS mentor_name
       FROM rubric_assessments ra
       JOIN evaluation_rubrics r ON ra.rubric_id = r.id
       JOIN users u ON ra.mentor_id = u.id
       WHERE ra.startup_id = $1
       ORDER BY ra.submitted_at DESC`,
      [startupId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get assessments error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch assessments.' } });
  }
};

/**
 * GET /api/v1/evaluation/startups/:startupId/progress
 * Aggregated progress data for charts (period_label, weighted_score per assessment)
 */
exports.getProgress = async (req, res) => {
  try {
    const { startupId } = req.params;
    const result = await db.query(
      `SELECT ra.period_label, ra.weighted_score, ra.submitted_at, r.name AS rubric_name, u.full_name AS mentor_name
       FROM rubric_assessments ra
       JOIN evaluation_rubrics r ON ra.rubric_id = r.id
       JOIN users u ON ra.mentor_id = u.id
       WHERE ra.startup_id = $1
       ORDER BY ra.submitted_at ASC`,
      [startupId]
    );
    res.json({
      success: true,
      data: result.rows.map(r => ({ ...r, weighted_score: parseFloat(r.weighted_score) }))
    });
  } catch (err) {
    console.error('Get progress error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch progress.' } });
  }
};

// ─── Evaluation Periods ───────────────────────────────────────────────────────

/**
 * POST /api/v1/evaluation/periods
 * Coordinator creates an evaluation period linked to a rubric
 */
exports.createPeriod = async (req, res) => {
  try {
    const { label, rubric_id, start_date, end_date, phase } = req.body;
    if (!label || !start_date || !end_date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'label, start_date, and end_date are required.' } });
    }
    if (new Date(end_date) <= new Date(start_date)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'end_date must be after start_date.' } });
    }
    if (rubric_id) {
      const rCheck = await db.query(`SELECT id FROM evaluation_rubrics WHERE id = $1 AND is_active = TRUE`, [rubric_id]);
      if (rCheck.rows.length === 0) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Rubric not found or inactive.' } });
      }
    }
    const result = await db.query(
      `INSERT INTO evaluation_periods (label, rubric_id, start_date, end_date, phase, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [label, rubric_id || null, start_date, end_date, phase || 'prototyping', req.user.id]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create period error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create evaluation period.' } });
  }
};

/**
 * GET /api/v1/evaluation/periods
 * List evaluation periods with rubric name and compliance summary counts
 */
exports.listPeriods = async (req, res) => {
  try {
    const { phase } = req.query;
    const params = [];
    let where = '';
    if (phase) {
      params.push(phase);
      where = `WHERE ep.phase = $1`;
    }
    const result = await db.query(
      `SELECT
         ep.*,
         er.name AS rubric_name,
         -- total active mentor-startup pairs in this phase
         (SELECT COUNT(DISTINCT ma.mentor_id)
          FROM mentor_assignments ma
          JOIN innovation_applications ia ON ia.id = ma.application_id
          JOIN startups s ON s.application_id = ia.id
          WHERE ma.is_active = TRUE) AS total_mentors,
         -- how many assessments have been submitted for this period
         (SELECT COUNT(*)
          FROM rubric_assessments ra
          WHERE ra.evaluation_period_id = ep.id) AS submitted_assessments
       FROM evaluation_periods ep
       LEFT JOIN evaluation_rubrics er ON er.id = ep.rubric_id
       ${where}
       ORDER BY ep.start_date DESC`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List periods error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch evaluation periods.' } });
  }
};

/**
 * GET /api/v1/evaluation/periods/:periodId/compliance
 * Coordinator oversight: per mentor-startup pair, show progress report and assessment status
 */
exports.getComplianceDashboard = async (req, res) => {
  try {
    const { periodId } = req.params;
    const period = await db.query(`SELECT * FROM evaluation_periods WHERE id = $1`, [periodId]);
    if (period.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Evaluation period not found.' } });
    }
    const result = await db.query(
      `SELECT
         u.id AS mentor_id,
         u.full_name AS mentor_name,
         s.id AS startup_id,
         s.name AS startup_name,
         s.founder_name,
         pr.id AS progress_report_id,
         pr.submitted_at AS report_submitted_at,
         ra.id AS assessment_id,
         ra.weighted_score,
         ra.submitted_at AS assessment_submitted_at
       FROM mentor_assignments ma
       JOIN users u ON u.id = ma.mentor_id
       JOIN innovation_applications ia ON ia.id = ma.application_id
       JOIN startups s ON s.application_id = ia.id
       LEFT JOIN progress_reports pr
         ON pr.startup_id = s.id AND pr.evaluation_period_id = $1
       LEFT JOIN rubric_assessments ra
         ON ra.startup_id = s.id AND ra.evaluation_period_id = $1 AND ra.mentor_id = ma.mentor_id
       WHERE ma.is_active = TRUE
       ORDER BY u.full_name, s.name`,
      [periodId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Compliance dashboard error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch compliance data.' } });
  }
};

/**
 * GET /api/v1/evaluation/periods/:periodId/pending
 * Mentor: startups that submitted a progress report for this period but haven't been assessed yet
 */
exports.getPeriodPendingEvaluations = async (req, res) => {
  try {
    const { periodId } = req.params;
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT
         s.id AS startup_id,
         s.name AS startup_name,
         s.founder_name,
         s.department,
         pr.id AS progress_report_id,
         pr.completed,
         pr.blockers,
         pr.next_steps,
         pr.submitted_at AS report_submitted_at,
         sm.planned_deliverable
       FROM startups s
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
       JOIN progress_reports pr ON pr.startup_id = s.id AND pr.evaluation_period_id = $2
       LEFT JOIN startup_milestones sm ON sm.startup_id = s.id AND sm.evaluation_period_id = $2
       LEFT JOIN rubric_assessments ra
         ON ra.startup_id = s.id AND ra.evaluation_period_id = $2 AND ra.mentor_id = $1
       WHERE ra.id IS NULL
       ORDER BY pr.submitted_at ASC`,
      [mentorId, periodId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Pending evaluations error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch pending evaluations.' } });
  }
};

// ─── Innovator: Milestones & Progress Reports ─────────────────────────────────

/**
 * POST /api/v1/evaluation/periods/:periodId/milestones
 * Innovator sets (or updates) their milestone plan for a period
 */
exports.setMilestone = async (req, res) => {
  try {
    const { periodId } = req.params;
    const { planned_deliverable } = req.body;
    if (!planned_deliverable || !planned_deliverable.trim()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'planned_deliverable is required.' } });
    }
    const startupRow = await db.query(`SELECT id FROM startups WHERE user_id = $1 LIMIT 1`, [req.user.id]);
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No startup found for this user.' } });
    }
    const startupId = startupRow.rows[0].id;
    const result = await db.query(
      `INSERT INTO startup_milestones (evaluation_period_id, startup_id, planned_deliverable)
       VALUES ($1, $2, $3)
       ON CONFLICT (evaluation_period_id, startup_id)
       DO UPDATE SET planned_deliverable = EXCLUDED.planned_deliverable, updated_at = NOW()
       RETURNING *`,
      [periodId, startupId, planned_deliverable.trim()]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Set milestone error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to save milestone.' } });
  }
};

/**
 * POST /api/v1/evaluation/periods/:periodId/progress-report
 * Innovator submits a progress report; notifies assigned mentor
 */
exports.submitProgressReport = async (req, res) => {
  try {
    const { periodId } = req.params;
    const { completed, blockers, next_steps } = req.body;
    if (!completed || !completed.trim()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'completed field is required.' } });
    }

    const periodRow = await db.query(`SELECT * FROM evaluation_periods WHERE id = $1`, [periodId]);
    if (periodRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Evaluation period not found.' } });
    }
    const period = periodRow.rows[0];
    const now = new Date();
    if (now < new Date(period.start_date) || now > new Date(period.end_date)) {
      return res.status(400).json({ success: false, error: { code: 'PERIOD_CLOSED', message: 'This evaluation period is not currently open.' } });
    }

    const startupRow = await db.query(
      `SELECT s.id, s.name FROM startups s WHERE s.user_id = $1 LIMIT 1`,
      [req.user.id]
    );
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No startup found for this user.' } });
    }
    const { id: startupId, name: startupName } = startupRow.rows[0];

    const existing = await db.query(
      `SELECT id FROM progress_reports WHERE evaluation_period_id = $1 AND startup_id = $2`,
      [periodId, startupId]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'A progress report has already been submitted for this period.' } });
    }

    const result = await db.query(
      `INSERT INTO progress_reports (evaluation_period_id, startup_id, submitted_by, completed, blockers, next_steps)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [periodId, startupId, req.user.id, completed.trim(), blockers?.trim() || null, next_steps?.trim() || null]
    );

    // Notify assigned mentor
    const mentorRow = await db.query(
      `SELECT ma.mentor_id FROM mentor_assignments ma
       JOIN innovation_applications ia ON ia.id = ma.application_id
       JOIN startups s ON s.application_id = ia.id
       WHERE s.id = $1 AND ma.is_active = TRUE LIMIT 1`,
      [startupId]
    );
    if (mentorRow.rows.length > 0) {
      await createNotificationInternal(
        mentorRow.rows[0].mentor_id, 'info',
        'Progress Report Submitted',
        `"${startupName}" has submitted their progress report for "${period.label}". Please complete your evaluation.`,
        '/dashboard/mentor?tab=evaluations'
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Submit progress report error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit progress report.' } });
  }
};

/**
 * GET /api/v1/evaluation/my-assessments
 * Innovator: full assessment detail including per-criterion scores and mentor comments
 */
exports.getMyAssessmentDetail = async (req, res) => {
  try {
    const startupRow = await db.query(`SELECT id FROM startups WHERE user_id = $1 LIMIT 1`, [req.user.id]);
    if (startupRow.rows.length === 0) {
      return res.json({ success: true, data: [] });
    }
    const startupId = startupRow.rows[0].id;
    const result = await db.query(
      `SELECT
         ra.id, ra.period_label, ra.scores, ra.weighted_score, ra.overall_comment, ra.submitted_at,
         ra.evaluation_period_id,
         er.name AS rubric_name, er.criteria AS rubric_criteria,
         u.full_name AS mentor_name,
         ep.label AS ep_label, ep.start_date, ep.end_date
       FROM rubric_assessments ra
       JOIN evaluation_rubrics er ON er.id = ra.rubric_id
       JOIN users u ON u.id = ra.mentor_id
       LEFT JOIN evaluation_periods ep ON ep.id = ra.evaluation_period_id
       WHERE ra.startup_id = $1
       ORDER BY ra.submitted_at DESC`,
      [startupId]
    );
    res.json({
      success: true,
      data: result.rows.map(r => ({ ...r, weighted_score: parseFloat(r.weighted_score) }))
    });
  } catch (err) {
    console.error('Get my assessment detail error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch assessments.' } });
  }
};

/**
 * GET /api/v1/evaluation/periods/:periodId/my-status
 * Innovator: milestone and progress report status for a specific period
 */
exports.getMyPeriodStatus = async (req, res) => {
  try {
    const { periodId } = req.params;
    const startupRow = await db.query(`SELECT id FROM startups WHERE user_id = $1 LIMIT 1`, [req.user.id]);
    if (startupRow.rows.length === 0) {
      return res.json({ success: true, data: { milestone: null, progress_report: null } });
    }
    const startupId = startupRow.rows[0].id;
    const [milestoneRes, reportRes] = await Promise.all([
      db.query(`SELECT * FROM startup_milestones WHERE evaluation_period_id = $1 AND startup_id = $2`, [periodId, startupId]),
      db.query(`SELECT * FROM progress_reports WHERE evaluation_period_id = $1 AND startup_id = $2`, [periodId, startupId])
    ]);
    res.json({
      success: true,
      data: {
        milestone: milestoneRes.rows[0] || null,
        progress_report: reportRes.rows[0] || null
      }
    });
  } catch (err) {
    console.error('Get my period status error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch period status.' } });
  }
};
