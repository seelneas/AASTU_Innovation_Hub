const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');
const { mentorWorkspaceLink } = require('../utils/mentorNotificationLinks');

// Fixed evaluation criteria per AASTU form VPRT/LTT/OF/005 (total max = 100)
const APPLICATION_EVALUATION_CRITERIA = [
  { name: 'Project Feasibility',                                     max_score: 10 },
  { name: 'Positive impact on the society/environment',              max_score: 10 },
  { name: 'Directly solve community/Industry Problem',               max_score: 10 },
  { name: 'Availability of local demand',                            max_score: 10 },
  { name: 'Easiness of mass manufacturability',                      max_score: 10 },
  { name: 'Potential to be a startup business enterprise',           max_score: 10 },
  { name: 'Easiness of marketability',                               max_score:  5 },
  { name: 'Possibility to be done from locally available material',  max_score: 10 },
  { name: 'Project Innovativeness',                                  max_score: 10 },
  { name: 'Consistency with University thematic area',               max_score:  5 },
  { name: 'Time frame/Schedule less than one year',                  max_score: 10 },
];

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
 * Mentor submits a scored assessment for a startup.
 * When an evaluation_period_id is provided and that period has a criteria_snapshot,
 * the snapshot is used for scoring (not the live rubric). This ensures historical
 * assessments stay consistent even if the base rubric is later edited.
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

    // Use the period's frozen criteria snapshot if available; fall back to live rubric
    let criteria = rubricResult.rows[0].criteria;
    if (evaluation_period_id) {
      const periodRes = await db.query(
        `SELECT criteria_snapshot FROM evaluation_periods WHERE id = $1`,
        [evaluation_period_id]
      );
      if (periodRes.rows.length > 0 && periodRes.rows[0].criteria_snapshot) {
        criteria = periodRes.rows[0].criteria_snapshot;
      }
    }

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
 * GET /api/v1/evaluation/mentor-action-summary
 * Per-startup action counts for mentor workspace + sidebar badges.
 */
exports.getMentorActionSummary = async (req, res) => {
  try {
    const mentorId = req.user.id;

    const startupsRes = await db.query(
      `SELECT s.id, s.name, s.founder_name, s.department, s.pipeline_stage, s.pipeline_status
       FROM startups s
       JOIN innovation_applications a ON a.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = a.id AND ma.is_active = TRUE
       WHERE ma.mentor_id = $1
       ORDER BY s.name ASC`,
      [mentorId]
    );

    const [
      applicationsRes,
      evaluationsRes,
      documentsRes,
      grantsRes,
      resourcesRes,
      agreementsRes,
    ] = await Promise.all([
      db.query(
        `SELECT COUNT(*)::int AS n
         FROM innovation_applications a
         JOIN mentor_assignments ma ON ma.application_id = a.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
         WHERE a.status IN ('submitted', 'under_review')`,
        [mentorId]
      ),
      db.query(
        `SELECT s.id AS startup_id, COUNT(*)::int AS n
         FROM startups s
         JOIN innovation_applications ia ON ia.id = s.application_id
         JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
         JOIN progress_reports pr ON pr.startup_id = s.id
         JOIN evaluation_periods ep ON ep.id = pr.evaluation_period_id
           AND ep.start_date <= NOW() AND ep.end_date >= NOW()
         LEFT JOIN rubric_assessments ra
           ON ra.startup_id = s.id AND ra.evaluation_period_id = ep.id AND ra.mentor_id = $1
         WHERE ra.id IS NULL
         GROUP BY s.id`,
        [mentorId]
      ),
      db.query(
        `SELECT s.id AS startup_id, COUNT(*)::int AS n
         FROM incubation_documents d
         JOIN startups s ON s.id = d.startup_id
         JOIN innovation_applications ia ON ia.id = s.application_id
         JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
         WHERE d.status = 'sent_to_mentor'
            OR (d.status = 'submitted' AND d.submitted_to = 'mentor')
         GROUP BY s.id`,
        [mentorId]
      ),
      db.query(
        `SELECT ge.startup_id, COUNT(*)::int AS n
         FROM grant_evidence ge
         JOIN startups s ON s.id = ge.startup_id
         JOIN innovation_applications ia ON ia.id = s.application_id
         JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
         WHERE ge.status = 'pending'
         GROUP BY ge.startup_id`,
        [mentorId]
      ),
      db.query(
        `SELECT rr.startup_id, COUNT(*)::int AS n
         FROM resource_requests rr
         JOIN startups s ON s.id = rr.startup_id
         JOIN innovation_applications ia ON ia.id = s.application_id
         JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
         WHERE rr.status = 'pending'
         GROUP BY rr.startup_id`,
        [mentorId]
      ),
      db.query(
        `SELECT s.id AS startup_id
         FROM startups s
         JOIN users u ON u.id = s.user_id
         JOIN mentor_assignments ma ON ma.application_id = s.application_id AND ma.mentor_id = $1 AND ma.is_active = TRUE
         LEFT JOIN incubation_documents d ON d.startup_id = s.id
         GROUP BY s.id
         HAVING
           MAX(CASE WHEN d.doc_type = 'detailed_proposal' THEN d.status END)
             IN ('approved', 'mentor_approved')
           AND MAX(CASE WHEN d.doc_type = 'budget_list' THEN d.status END)
             IN ('approved', 'mentor_approved')
           AND COALESCE(MAX(CASE WHEN d.doc_type = 'agreement_letter' THEN d.status END), '') NOT IN (
             'sent_to_mentor', 'submitted', 'mentor_approved', 'approved', 'signed'
           )`,
        [mentorId]
      ),
    ]);

    const toMap = (rows, key = 'startup_id') =>
      Object.fromEntries(rows.map((r) => [r[key], Number(r.n) || 1]));

    const evalMap = toMap(evaluationsRes.rows);
    const docMap = toMap(documentsRes.rows);
    const grantMap = toMap(grantsRes.rows);
    const resourceMap = toMap(resourcesRes.rows);
    const agreementSet = new Set(agreementsRes.rows.map((r) => r.startup_id));

    const startups = startupsRes.rows.map((s) => {
      const actions = {
        evaluations: evalMap[s.id] || 0,
        documents: docMap[s.id] || 0,
        grants: grantMap[s.id] || 0,
        resources: resourceMap[s.id] || 0,
        award_letters: agreementSet.has(s.id) ? 1 : 0,
      };
      const total = Object.values(actions).reduce((sum, n) => sum + n, 0);
      return { ...s, actions, total };
    });

    const totals = startups.reduce(
      (acc, s) => ({
        evaluations: acc.evaluations + s.actions.evaluations,
        documents: acc.documents + s.actions.documents,
        grants: acc.grants + s.actions.grants,
        resources: acc.resources + s.actions.resources,
        award_letters: acc.award_letters + s.actions.award_letters,
        startups: acc.startups + (s.total > 0 ? 1 : 0),
      }),
      { evaluations: 0, documents: 0, grants: 0, resources: 0, award_letters: 0, startups: 0 }
    );

    res.json({
      success: true,
      data: {
        applications_pending: applicationsRes.rows[0]?.n || 0,
        startups,
        totals,
      },
    });
  } catch (err) {
    console.error('Mentor action summary error:', err);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch mentor action summary.' },
    });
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
 * Coordinator creates an evaluation period.
 * If a rubric is linked, its criteria are snapshotted into criteria_snapshot.
 * The coordinator may pass a custom criteria_snapshot in the body to override the rubric copy.
 */
exports.createPeriod = async (req, res) => {
  try {
    const { label, rubric_id, start_date, end_date, phase, quarter, criteria_snapshot } = req.body;
    if (!label || !start_date || !end_date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'label, start_date, and end_date are required.' } });
    }
    if (new Date(end_date) <= new Date(start_date)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'end_date must be after start_date.' } });
    }

    let snapshotToStore = null;

    if (rubric_id) {
      const rCheck = await db.query(`SELECT id, criteria FROM evaluation_rubrics WHERE id = $1 AND is_active = TRUE`, [rubric_id]);
      if (rCheck.rows.length === 0) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Rubric not found or inactive.' } });
      }
      // Coordinator-provided snapshot overrides the rubric copy; else use rubric criteria as-is
      snapshotToStore = criteria_snapshot ?? rCheck.rows[0].criteria;
    } else if (criteria_snapshot) {
      snapshotToStore = criteria_snapshot;
    }

    // Validate snapshot weights sum to 100 if provided
    if (snapshotToStore) {
      const total = snapshotToStore.reduce((s, c) => s + (parseFloat(c.weight) || 0), 0);
      if (Math.abs(total - 100) > 0.01) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Criteria weights must sum to 100. Current: ${total}` } });
      }
    }

    const result = await db.query(
      `INSERT INTO evaluation_periods (label, rubric_id, start_date, end_date, phase, quarter, criteria_snapshot, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [label, rubric_id || null, start_date, end_date, phase || 'prototyping',
       quarter || null, snapshotToStore ? JSON.stringify(snapshotToStore) : null, req.user.id]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create period error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create evaluation period.' } });
  }
};

/**
 * PATCH /api/v1/evaluation/periods/:periodId
 * Coordinator adjusts a period's criteria_snapshot before it starts.
 * Once start_date is reached the period is locked and edits are rejected.
 */
exports.updatePeriod = async (req, res) => {
  try {
    const { periodId } = req.params;
    const { label, criteria_snapshot, rubric_id } = req.body;

    const periodRes = await db.query(`SELECT * FROM evaluation_periods WHERE id = $1`, [periodId]);
    if (periodRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Evaluation period not found.' } });
    }

    const period = periodRes.rows[0];

    // Auto-lock if start_date already passed
    if (!period.is_locked && new Date(period.start_date) <= new Date()) {
      await db.query(`UPDATE evaluation_periods SET is_locked = TRUE, updated_at = NOW() WHERE id = $1`, [periodId]);
      return res.status(409).json({ success: false, error: { code: 'PERIOD_LOCKED', message: 'This period has already started and its criteria are locked.' } });
    }
    if (period.is_locked) {
      return res.status(409).json({ success: false, error: { code: 'PERIOD_LOCKED', message: 'This period has already started and its criteria are locked.' } });
    }

    let snapshotToStore = period.criteria_snapshot;

    if (criteria_snapshot !== undefined) {
      const total = criteria_snapshot.reduce((s, c) => s + (parseFloat(c.weight) || 0), 0);
      if (Math.abs(total - 100) > 0.01) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Criteria weights must sum to 100. Current: ${total}` } });
      }
      snapshotToStore = criteria_snapshot;
    } else if (rubric_id && rubric_id !== period.rubric_id) {
      // Switching rubric — re-snapshot from the new rubric
      const rCheck = await db.query(`SELECT criteria FROM evaluation_rubrics WHERE id = $1 AND is_active = TRUE`, [rubric_id]);
      if (rCheck.rows.length === 0) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Rubric not found or inactive.' } });
      }
      snapshotToStore = rCheck.rows[0].criteria;
    }

    const result = await db.query(
      `UPDATE evaluation_periods SET
         label             = COALESCE($1, label),
         rubric_id         = COALESCE($2, rubric_id),
         criteria_snapshot = COALESCE($3, criteria_snapshot),
         updated_at        = NOW()
       WHERE id = $4 RETURNING *`,
      [label || null, rubric_id || null, snapshotToStore ? JSON.stringify(snapshotToStore) : null, periodId]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update period error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update evaluation period.' } });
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

    if (now > new Date(period.end_date)) {
      return res.status(400).json({ success: false, error: { code: 'PERIOD_CLOSED', message: 'This evaluation period has already closed.' } });
    }

    if (now < new Date(period.start_date)) {
      // Allow early access if previous quarter in the same cycle was already submitted
      let canAccessEarly = false;
      if (period.quarter && period.quarter > 1 && period.cycle_id) {
        const prevPeriodRes = await db.query(
          `SELECT id FROM evaluation_periods WHERE cycle_id = $1 AND quarter = $2`,
          [period.cycle_id, period.quarter - 1]
        );
        if (prevPeriodRes.rows.length > 0) {
          const prevAssessmentRes = await db.query(
            `SELECT ra.id FROM rubric_assessments ra
             JOIN startups s ON s.id = ra.startup_id
             WHERE ra.evaluation_period_id = $1 AND s.user_id = $2`,
            [prevPeriodRes.rows[0].id, req.user.id]
          );
          canAccessEarly = prevAssessmentRes.rows.length > 0;
        }
      }
      if (!canAccessEarly) {
        return res.status(400).json({ success: false, error: { code: 'PERIOD_NOT_OPEN', message: 'This evaluation period has not started yet. Complete the previous quarter first.' } });
      }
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
        `Progress report — ${startupName}`,
        `${startupName} submitted a progress report for "${period.label}". Open Evaluations to complete your rubric assessment.`,
        mentorWorkspaceLink(startupId, 'evaluations')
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
         ep.label AS ep_label, ep.start_date, ep.end_date, ep.quarter,
         COALESCE(ep.criteria_snapshot, er.criteria) AS effective_criteria
       FROM rubric_assessments ra
       JOIN evaluation_rubrics er ON er.id = ra.rubric_id
       JOIN users u ON u.id = ra.mentor_id
       LEFT JOIN evaluation_periods ep ON ep.id = ra.evaluation_period_id
       WHERE ra.startup_id = $1
       ORDER BY ep.quarter ASC NULLS LAST, ra.submitted_at ASC`,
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

/**
 * GET /api/v1/evaluation/my-progress-reports
 * Innovator: all progress reports submitted by this startup, with period metadata
 */
exports.getMyProgressReports = async (req, res) => {
  try {
    const startupRow = await db.query(`SELECT id FROM startups WHERE user_id = $1 LIMIT 1`, [req.user.id]);
    if (startupRow.rows.length === 0) {
      return res.json({ success: true, data: [] });
    }
    const startupId = startupRow.rows[0].id;
    const result = await db.query(
      `SELECT pr.*, ep.label AS period_label, ep.quarter, ep.cycle_id, ep.start_date, ep.end_date
       FROM progress_reports pr
       JOIN evaluation_periods ep ON ep.id = pr.evaluation_period_id
       WHERE pr.startup_id = $1
       ORDER BY ep.quarter ASC NULLS LAST, pr.submitted_at ASC`,
      [startupId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get my progress reports error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch progress reports.' } });
  }
};

// ─── Evaluation Cycles ────────────────────────────────────────────────────────

function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * POST /api/v1/evaluation/cycles
 * Coordinator creates a named evaluation cycle with a passing mark.
 * Automatically generates 4 quarterly evaluation periods spanning one year.
 */
exports.createCycle = async (req, res) => {
  try {
    const { label, phase, passing_mark, start_date, rubric_id } = req.body;

    if (!label || !start_date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'label and start_date are required.' } });
    }

    const mark = parseFloat(passing_mark);
    if (isNaN(mark) || mark < 0 || mark > 5) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'passing_mark must be between 0 and 5.' } });
    }

    let criteria = null;
    if (rubric_id) {
      const rRes = await db.query(
        'SELECT criteria FROM evaluation_rubrics WHERE id = $1 AND is_active = TRUE',
        [rubric_id]
      );
      if (rRes.rows.length === 0) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Rubric not found or inactive.' } });
      }
      criteria = rRes.rows[0].criteria;
    }

    const cycleRes = await db.query(
      `INSERT INTO evaluation_cycles (label, phase, passing_mark, start_date, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [label, phase || 'prototyping', mark, start_date, req.user.id]
    );
    const cycle = cycleRes.rows[0];

    // Auto-create 4 quarterly periods spread across 12 months
    const quarters = [
      { label: `${label} — Q1`, quarter: 1, offset: 0 },
      { label: `${label} — Q2`, quarter: 2, offset: 3 },
      { label: `${label} — Q3`, quarter: 3, offset: 6 },
      { label: `${label} — Q4`, quarter: 4, offset: 9 },
    ];

    for (const q of quarters) {
      const qStart = addMonths(new Date(start_date), q.offset);
      const qEnd   = addMonths(new Date(start_date), q.offset + 3);
      qEnd.setDate(qEnd.getDate() - 1);

      await db.query(
        `INSERT INTO evaluation_periods
           (label, rubric_id, start_date, end_date, phase, quarter, criteria_snapshot, created_by, cycle_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          q.label,
          rubric_id || null,
          qStart.toISOString(),
          qEnd.toISOString(),
          phase || 'prototyping',
          q.quarter,
          criteria ? JSON.stringify(criteria) : null,
          req.user.id,
          cycle.id,
        ]
      );
    }

    res.status(201).json({ success: true, data: cycle });
  } catch (err) {
    console.error('Create cycle error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create evaluation cycle.' } });
  }
};

/**
 * GET /api/v1/evaluation/cycles
 * List all evaluation cycles with period completion counts
 */
exports.listCycles = async (req, res) => {
  try {
    const { phase } = req.query;
    const params = [];
    let where = '';
    if (phase) { params.push(phase); where = 'WHERE ec.phase = $1'; }

    const result = await db.query(
      `SELECT
         ec.*,
         COUNT(DISTINCT ep.id)::INT                                              AS period_count,
         COUNT(DISTINCT ep.id) FILTER (WHERE NOW() > ep.end_date)::INT           AS completed_periods,
         COUNT(DISTINCT ra.startup_id)::INT                                       AS startups_evaluated
       FROM evaluation_cycles ec
       LEFT JOIN evaluation_periods ep ON ep.cycle_id = ec.id
       LEFT JOIN rubric_assessments ra ON ra.evaluation_period_id = ep.id
       ${where}
       GROUP BY ec.id
       ORDER BY ec.start_date DESC`,
      params
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List cycles error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch evaluation cycles.' } });
  }
};

/**
 * GET /api/v1/evaluation/cycles/:cycleId/eligibility
 * Per-startup: average weighted score across all periods in this cycle vs passing mark.
 * Returns both startups that have scores AND all stage-2/3 startups that have none yet.
 */
exports.getCycleEligibility = async (req, res) => {
  try {
    const { cycleId } = req.params;

    const cycleRes = await db.query('SELECT * FROM evaluation_cycles WHERE id = $1', [cycleId]);
    if (cycleRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Evaluation cycle not found.' } });
    }
    const cycle = cycleRes.rows[0];

    // Also include periods belonging to cycle to count how many exist
    const periodCountRes = await db.query(
      'SELECT COUNT(*)::INT AS cnt FROM evaluation_periods WHERE cycle_id = $1',
      [cycleId]
    );
    const totalPeriods = periodCountRes.rows[0].cnt;

    // Startups that have at least one assessment in this cycle's periods
    const scoredRes = await db.query(
      `SELECT
         s.id                                                              AS startup_id,
         s.name                                                            AS startup_name,
         s.founder_name,
         s.department,
         s.pipeline_stage,
         COUNT(DISTINCT ra.evaluation_period_id)::INT                     AS periods_evaluated,
         ROUND(AVG(ra.weighted_score)::NUMERIC, 2)                        AS avg_score,
         $2::NUMERIC                                                       AS passing_mark,
         (AVG(ra.weighted_score) IS NOT NULL
          AND AVG(ra.weighted_score) >= $2)                               AS is_eligible
       FROM evaluation_periods ep
       JOIN rubric_assessments ra ON ra.evaluation_period_id = ep.id
       JOIN startups s ON s.id = ra.startup_id
       WHERE ep.cycle_id = $1
       GROUP BY s.id, s.name, s.founder_name, s.department, s.pipeline_stage
       ORDER BY avg_score DESC NULLS LAST`,
      [cycleId, cycle.passing_mark]
    );

    // Startups in prototyping/competition stage with NO score yet in this cycle
    const unscoredRes = await db.query(
      `SELECT
         s.id          AS startup_id,
         s.name        AS startup_name,
         s.founder_name,
         s.department,
         s.pipeline_stage,
         0::INT        AS periods_evaluated,
         NULL          AS avg_score,
         $1::NUMERIC   AS passing_mark,
         false         AS is_eligible
       FROM startups s
       WHERE s.pipeline_stage IN (2, 3)
         AND s.id NOT IN (
           SELECT DISTINCT ra.startup_id
           FROM rubric_assessments ra
           JOIN evaluation_periods ep ON ep.id = ra.evaluation_period_id
           WHERE ep.cycle_id = $2
         )
       ORDER BY s.name`,
      [cycle.passing_mark, cycleId]
    );

    res.json({
      success: true,
      data: {
        cycle,
        total_periods: totalPeriods,
        eligibility: [
          ...scoredRes.rows.map(r => ({
            ...r,
            avg_score: r.avg_score !== null ? parseFloat(r.avg_score) : null,
            passing_mark: parseFloat(r.passing_mark),
          })),
          ...unscoredRes.rows.map(r => ({
            ...r,
            passing_mark: parseFloat(r.passing_mark),
          })),
        ],
      },
    });
  } catch (err) {
    console.error('Get cycle eligibility error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch eligibility data.' } });
  }
};

// ─── Application-stage Evaluation (pre-approval) ─────────────────────────────

/**
 * GET /api/v1/evaluation/criteria
 * Returns the fixed evaluation criteria so the frontend can render the form.
 */
exports.getApplicationEvaluationCriteria = (_req, res) => {
  res.json({ success: true, data: APPLICATION_EVALUATION_CRITERIA });
};

/**
 * GET /api/v1/evaluation/my-assigned-applications
 * Mentor: applications assigned to them that still need an evaluation submitted.
 */
exports.getMyAssignedApplications = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT
         a.id, a.project_title, a.full_name, a.department, a.application_area,
         a.short_summary, a.status, a.created_at,
         ma.application_area AS assigned_area,
         ma.assigned_at,
         ae.id AS evaluation_id,
         ae.total_score,
         ae.submitted_at AS evaluated_at
       FROM innovation_applications a
       JOIN mentor_assignments ma ON ma.application_id = a.id
         AND ma.mentor_id = $1 AND ma.is_active = TRUE
       LEFT JOIN application_evaluations ae
         ON ae.application_id = a.id AND ae.mentor_id = $1
       WHERE a.status IN ('submitted', 'under_review')
       ORDER BY a.created_at ASC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get assigned applications error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch assigned applications.' } });
  }
};

/**
 * POST /api/v1/evaluation/applications/:applicationId/evaluate
 * Mentor submits a scored evaluation for an application using the fixed criteria.
 * Body: { scores: { "Project Feasibility": 8, ... }, general_comment?: "..." }
 *
 * After all assigned mentors evaluate, the system auto-approves or auto-rejects
 * based on whether the average total score meets the window's passing_mark.
 */
exports.submitApplicationEvaluation = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { scores, general_comment } = req.body;
    const mentorId = req.user.id;

    if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'scores must be an object keyed by criterion name.' } });
    }

    // Verify this mentor is assigned to the application
    const assignmentCheck = await db.query(
      `SELECT ma.id FROM mentor_assignments ma WHERE ma.application_id = $1 AND ma.mentor_id = $2 AND ma.is_active = TRUE`,
      [applicationId, mentorId]
    );
    if (assignmentCheck.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not assigned to evaluate this application.' } });
    }

    // Verify application is in a reviewable state
    const appRes = await db.query(
      `SELECT a.project_title, a.user_id, a.status,
              aw.passing_mark
       FROM innovation_applications a
       LEFT JOIN application_windows aw ON aw.is_active = TRUE
       WHERE a.id = $1`,
      [applicationId]
    );
    if (appRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Application not found.' } });
    }
    const app = appRes.rows[0];
    if (!['submitted', 'under_review'].includes(app.status)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: `Application is already "${app.status}" and cannot be evaluated.` } });
    }

    // Validate and build scores array
    const scoredCriteria = [];
    let total = 0;
    for (const criterion of APPLICATION_EVALUATION_CRITERIA) {
      const raw = scores[criterion.name];
      const value = parseFloat(raw);
      if (raw === undefined || raw === null || isNaN(value)) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Missing score for criterion: "${criterion.name}"` } });
      }
      if (value < 0 || value > criterion.max_score) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `Score for "${criterion.name}" must be between 0 and ${criterion.max_score}.` } });
      }
      scoredCriteria.push({ criterion: criterion.name, score: value, max_score: criterion.max_score });
      total += value;
    }
    const totalScore = parseFloat(total.toFixed(2));

    // Insert evaluation (one per mentor per application)
    await db.query(
      `INSERT INTO application_evaluations (application_id, mentor_id, scores, total_score, general_comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (application_id, mentor_id) DO UPDATE
         SET scores = EXCLUDED.scores, total_score = EXCLUDED.total_score,
             general_comment = EXCLUDED.general_comment, submitted_at = NOW()`,
      [applicationId, mentorId, JSON.stringify(scoredCriteria), totalScore, general_comment || null]
    );

    // Move application to under_review on first evaluation
    if (app.status === 'submitted') {
      await db.query(
        `UPDATE innovation_applications SET status = 'under_review', updated_at = NOW() WHERE id = $1`,
        [applicationId]
      );
    }

    // Check if ALL assigned mentors have now submitted evaluations
    const [assignedRes, evaluatedRes] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS cnt FROM mentor_assignments WHERE application_id = $1 AND is_active = TRUE`, [applicationId]),
      db.query(`SELECT COUNT(*)::int AS cnt FROM application_evaluations WHERE application_id = $1`, [applicationId]),
    ]);

    const totalAssigned  = assignedRes.rows[0].cnt;
    const totalEvaluated = evaluatedRes.rows[0].cnt;

    if (totalEvaluated >= totalAssigned) {
      // All evaluations in — compute average and auto-decide
      const avgRes = await db.query(
        `SELECT ROUND(AVG(total_score)::NUMERIC, 2) AS avg_score FROM application_evaluations WHERE application_id = $1`,
        [applicationId]
      );
      const avgScore   = parseFloat(avgRes.rows[0].avg_score);
      const passingMark = app.passing_mark !== null ? parseFloat(app.passing_mark) : 50;
      const newStatus  = avgScore >= passingMark ? 'approved' : 'rejected';

      await db.query(
        `UPDATE innovation_applications
         SET status = $1, reviewer_notes = $2, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $3`,
        [
          newStatus,
          `Auto-${newStatus}: average evaluation score ${avgScore}/100 (passing mark: ${passingMark}/100).`,
          applicationId,
        ]
      );

      if (newStatus === 'approved') {
        // Promote to prototype stage
        const existing = await db.query(`SELECT id FROM startups WHERE application_id = $1`, [applicationId]);
        if (existing.rows.length === 0) {
          const appDetail = await db.query(
            `SELECT user_id, project_title, full_name, department, email_address AS email FROM innovation_applications WHERE id = $1`,
            [applicationId]
          );
          const d = appDetail.rows[0];
          await db.query(
            `INSERT INTO startups (user_id, application_id, name, founder_name, department, email, pipeline_stage, pipeline_status)
             VALUES ($1, $2, $3, $4, $5, $6, 2, 'prototyping')`,
            [d.user_id, applicationId, d.project_title, d.full_name, d.department, d.email]
          );
          await createNotificationInternal(
            d.user_id, 'success',
            'Application Approved — Advanced to Prototype Stage',
            `Your project "${d.project_title}" has been approved with an average score of ${avgScore}/100 and moved to the Prototype stage.`,
            '/dashboard/innovator'
          );
        }
      } else {
        const appDetail = await db.query(`SELECT user_id, project_title FROM innovation_applications WHERE id = $1`, [applicationId]);
        const d = appDetail.rows[0];
        await createNotificationInternal(
          d.user_id, 'error',
          'Application Not Approved',
          `Your project "${d.project_title}" received an average score of ${avgScore}/100, which is below the passing mark of ${passingMark}/100.`,
          '/dashboard/innovator'
        );
      }

      // Notify all coordinators of the final decision
      const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
      for (const coord of coordinators.rows) {
        await createNotificationInternal(
          coord.id,
          newStatus === 'approved' ? 'success' : 'warning',
          `Application ${newStatus === 'approved' ? 'Approved' : 'Rejected'} — Evaluation Complete`,
          `"${app.project_title}" received an average score of ${avgScore}/100 (passing mark: ${passingMark}/100) and has been ${newStatus}.`,
          '/dashboard/coordinator'
        );
      }
    }

    res.status(201).json({
      success: true,
      message: 'Evaluation submitted successfully.',
      data: { application_id: applicationId, total_score: totalScore, evaluations_in: totalEvaluated, evaluations_needed: totalAssigned },
    });
  } catch (err) {
    console.error('Submit application evaluation error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit evaluation.' } });
  }
};

/**
 * GET /api/v1/evaluation/applications/:applicationId/evaluations
 * Returns all submitted evaluations for an application (mentor sees own; CRD+ sees all).
 */
exports.getApplicationEvaluations = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { role, id: userId } = req.user;

    const staffRoles = ['CRD', 'ADV', 'UIL', 'VP', 'PRES'];
    let query, params;

    if (staffRoles.includes(role)) {
      query = `
        SELECT ae.*, u.full_name AS mentor_name, ma.application_area AS assigned_area
        FROM application_evaluations ae
        JOIN users u ON u.id = ae.mentor_id
        JOIN mentor_assignments ma ON ma.application_id = ae.application_id AND ma.mentor_id = ae.mentor_id
        WHERE ae.application_id = $1
        ORDER BY ae.submitted_at ASC`;
      params = [applicationId];
    } else {
      // Mentor: only own evaluation
      query = `
        SELECT ae.*, u.full_name AS mentor_name, ma.application_area AS assigned_area
        FROM application_evaluations ae
        JOIN users u ON u.id = ae.mentor_id
        JOIN mentor_assignments ma ON ma.application_id = ae.application_id AND ma.mentor_id = ae.mentor_id
        WHERE ae.application_id = $1 AND ae.mentor_id = $2
        ORDER BY ae.submitted_at ASC`;
      params = [applicationId, userId];
    }

    const result = await db.query(query, params);

    // Also return aggregate if all evaluations are in
    const aggRes = await db.query(
      `SELECT
         COUNT(ae.id)::int AS total_evaluations,
         COUNT(ma.id)::int AS total_assigned,
         ROUND(AVG(ae.total_score)::NUMERIC, 2) AS average_score
       FROM mentor_assignments ma
       LEFT JOIN application_evaluations ae ON ae.application_id = ma.application_id AND ae.mentor_id = ma.mentor_id
       WHERE ma.application_id = $1 AND ma.is_active = TRUE`,
      [applicationId]
    );

    res.json({
      success: true,
      data: result.rows,
      aggregate: aggRes.rows[0],
    });
  } catch (err) {
    console.error('Get application evaluations error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch evaluations.' } });
  }
};

/**
 * GET /api/v1/evaluation/coordinator/application-scores
 * Coordinator: all applications with evaluating mentors, per-mentor scores,
 * average, pass/fail, and which journey mentor (if any) has been assigned.
 */
exports.getApplicationScoreOverview = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT
         a.id                        AS application_id,
         a.project_title,
         a.full_name                 AS applicant_name,
         a.department,
         a.status,
         a.created_at,
         COALESCE(aw.passing_mark, 50)::numeric AS passing_mark,
         s.id                        AS startup_id,
         s.journey_mentor_id,
         jm.full_name                AS journey_mentor_name,
         COALESCE(
           (SELECT json_agg(
              json_build_object(
                'mentor_id',    ae.mentor_id,
                'mentor_name',  mu.full_name,
                'total_score',  ae.total_score,
                'submitted_at', ae.submitted_at
              ) ORDER BY ae.submitted_at
            )
            FROM application_evaluations ae
            JOIN users mu ON mu.id = ae.mentor_id
            WHERE ae.application_id = a.id
           ),
           '[]'::json
         )                           AS evaluations,
         COUNT(DISTINCT ma.id)::int  AS total_assigned,
         (SELECT COUNT(*)::int FROM application_evaluations WHERE application_id = a.id) AS total_evaluated,
         (SELECT ROUND(AVG(total_score)::NUMERIC, 2) FROM application_evaluations WHERE application_id = a.id) AS average_score
       FROM innovation_applications a
       LEFT JOIN application_windows aw ON aw.is_active = TRUE
       LEFT JOIN mentor_assignments  ma ON ma.application_id = a.id AND ma.is_active = TRUE
       LEFT JOIN startups s  ON s.application_id = a.id
       LEFT JOIN users jm ON jm.id = s.journey_mentor_id
       GROUP BY a.id, aw.passing_mark, s.id, s.journey_mentor_id, jm.full_name
       ORDER BY a.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get application score overview error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch application scores.' } });
  }
};

/**
 * POST /api/v1/evaluation/applications/:applicationId/assign-journey-mentor
 * Coordinator assigns one of the evaluating mentors as the startup's journey mentor.
 * Body: { mentor_id }
 */
exports.assignJourneyMentor = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { mentor_id } = req.body;

    if (!mentor_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'mentor_id is required.' } });
    }

    // Application must be approved and have a linked startup
    const appRes = await db.query(
      `SELECT a.id, a.project_title, a.user_id, s.id AS startup_id
       FROM innovation_applications a
       JOIN startups s ON s.application_id = a.id
       WHERE a.id = $1 AND a.status = 'approved'`,
      [applicationId]
    );
    if (appRes.rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Application not found or not yet approved.' } });
    }
    const { startup_id, project_title, user_id } = appRes.rows[0];

    // Verify mentor evaluated this application and fetch their name in parallel
    const [evalCheck, mentorRes] = await Promise.all([
      db.query(
        `SELECT id FROM application_evaluations WHERE application_id = $1 AND mentor_id = $2`,
        [applicationId, mentor_id]
      ),
      db.query(`SELECT full_name FROM users WHERE id = $1`, [mentor_id]),
    ]);
    if (evalCheck.rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_MENTOR', message: 'Selected mentor did not evaluate this application.' } });
    }
    const mentorName = mentorRes.rows[0]?.full_name ?? 'Your mentor';

    await db.query(
      `UPDATE startups SET journey_mentor_id = $1, updated_at = NOW() WHERE id = $2`,
      [mentor_id, startup_id]
    );

    await Promise.all([
      createNotificationInternal(
        user_id, 'success',
        'Mentor Assigned for Your Journey',
        `${mentorName} has been assigned as your mentor for the next phase of "${project_title}".`,
        '/dashboard/innovator?tab=startup'
      ),
      createNotificationInternal(
        mentor_id, 'info',
        'Assigned as Journey Mentor',
        `You have been assigned as the journey mentor for "${project_title}".`,
        '/dashboard/mentor?tab=startups'
      ),
    ]);

    res.json({ success: true, message: 'Journey mentor assigned.', data: { startup_id, mentor_id, mentor_name: mentorName } });
  } catch (err) {
    console.error('Assign journey mentor error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to assign journey mentor.' } });
  }
};
