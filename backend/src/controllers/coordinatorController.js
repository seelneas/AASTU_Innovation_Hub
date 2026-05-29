const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');

const STAGE_LABELS = {
  2: 'Prototype / MVP',
  3: 'Competition',
  4: 'Incubation',
  5: 'Graduation',
};

const STAGE_STATUS = {
  2: 'prototyping',
  3: 'competition_ready',
  4: 'incubating',
  5: 'graduated',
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
        COUNT(*) FILTER (WHERE pipeline_stage = 4)      AS stage_incubating,
        COUNT(*) FILTER (WHERE pipeline_stage = 5)      AS stage_graduated
      FROM startups
    `);

    const activeComps = await db.query(`
      SELECT COUNT(*) AS active_competitions
      FROM competitions
      WHERE status IN ('upcoming', 'active')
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
          active_competitions: parseInt(activeComps.rows[0].active_competitions),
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
    if (current.pipeline_stage >= 5) {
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
      `UPDATE startups SET pipeline_stage = 5, pipeline_status = 'graduated', notes = COALESCE($1, notes), updated_at = NOW()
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
    const { name, description, date, max_winners, grant_limit, incubation_duration_months } = req.body;
    const coordinatorId = req.user.id;

    if (!name || !date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'name and date are required.' } });
    }

    const limitVal = grant_limit ? parseFloat(grant_limit) : 500000;
    if (isNaN(limitVal) || limitVal <= 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'grant_limit must be a positive number.' } });
    }

    const durationMonths = incubation_duration_months ? parseInt(incubation_duration_months) : 6;
    if (isNaN(durationMonths) || durationMonths < 1 || durationMonths > 120) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'incubation_duration_months must be between 1 and 120.' } });
    }

    const result = await db.query(
      `INSERT INTO competitions (name, description, date, max_winners, grant_limit, incubation_duration_months, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'upcoming', $7) RETURNING *`,
      [name, description || null, date, max_winners || 3, limitVal, durationMonths, coordinatorId]
    );
    const competition = result.rows[0];

    // Notify all eligible innovators (startups at stage >= 2 that meet the passing mark).
    // Skip the eligibility gate if no prototyping cycles exist yet.
    try {
      const cycleCountRes = await db.query(
        `SELECT COUNT(*) AS cnt FROM evaluation_cycles WHERE phase = 'prototyping'`
      );
      let eligibleUserIds = [];
      if (parseInt(cycleCountRes.rows[0].cnt) === 0) {
        // No cycles yet — notify all stage-2+ innovators
        const usersRes = await db.query(
          `SELECT s.user_id FROM startups s WHERE s.pipeline_stage >= 2`
        );
        eligibleUserIds = usersRes.rows.map(r => r.user_id);
      } else {
        // Notify only startups that passed every prototyping cycle
        const eligRes = await db.query(`
          SELECT s.user_id
          FROM startups s
          WHERE s.pipeline_stage >= 2
            AND NOT EXISTS (
              SELECT 1 FROM evaluation_cycles ec
              JOIN evaluation_periods ep ON ep.cycle_id = ec.id
              LEFT JOIN rubric_assessments ra ON ra.evaluation_period_id = ep.id AND ra.startup_id = s.id
              WHERE ec.phase = 'prototyping'
              GROUP BY ec.id, ec.passing_mark
              HAVING ROUND(AVG(ra.weighted_score)::NUMERIC, 2) < ec.passing_mark
                  OR AVG(ra.weighted_score) IS NULL
            )
        `);
        eligibleUserIds = eligRes.rows.map(r => r.user_id);
      }

      const compDate = new Date(competition.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      for (const userId of eligibleUserIds) {
        await createNotificationInternal(
          userId, 'info',
          `New Competition Open — ${competition.name}`,
          `A new competition "${competition.name}" is now open for registration. Date: ${compDate}. Go to the Competitions tab to register your startup.`,
          '/dashboard/innovator?tab=competitions'
        );
      }
    } catch (notifErr) {
      console.error('Competition notification error (non-fatal):', notifErr);
    }

    res.status(201).json({ success: true, data: competition });
  } catch (err) {
    console.error('Create competition error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create competition.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/competitions/:id
 * Update name, description, date, or max_winners of a non-completed competition.
 */
exports.updateCompetition = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, date, max_winners, incubation_duration_months } = req.body;

    const existing = await db.query('SELECT * FROM competitions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Competition not found.' } });
    }
    if (existing.rows[0].winners_selected) {
      return res.status(400).json({ success: false, error: { code: 'ALREADY_COMPLETED', message: 'Cannot edit a competition after winners have been selected.' } });
    }

    if (incubation_duration_months !== undefined) {
      const d = parseInt(incubation_duration_months);
      if (isNaN(d) || d < 1 || d > 120) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'incubation_duration_months must be between 1 and 120.' } });
      }
    }

    const result = await db.query(
      `UPDATE competitions
       SET name                      = COALESCE($1, name),
           description               = COALESCE($2, description),
           date                      = COALESCE($3, date),
           max_winners               = COALESCE($4, max_winners),
           incubation_duration_months = COALESCE($5, incubation_duration_months),
           updated_at                = NOW()
       WHERE id = $6
       RETURNING *`,
      [name ?? null, description ?? null, date ?? null, max_winners ?? null,
       incubation_duration_months !== undefined ? parseInt(incubation_duration_months) : null, id]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update competition error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update competition.' } });
  }
};

/**
 * DELETE /api/v1/coordinator/competitions/:id
 * Delete a competition that has not yet had winners selected.
 */
exports.deleteCompetition = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await db.query('SELECT * FROM competitions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Competition not found.' } });
    }
    if (existing.rows[0].winners_selected) {
      return res.status(400).json({ success: false, error: { code: 'ALREADY_COMPLETED', message: 'Cannot delete a competition after winners have been selected.' } });
    }

    await db.query('DELETE FROM competition_participants WHERE competition_id = $1', [id]);
    await db.query('DELETE FROM competitions WHERE id = $1', [id]);

    res.status(204).end();
  } catch (err) {
    console.error('Delete competition error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete competition.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/competitions/:id/grant-limit
 * Set or update the grant limit for a competition.
 * Body: { grant_limit }
 */
exports.setCompetitionGrantLimit = async (req, res) => {
  try {
    const { id } = req.params;
    const { grant_limit } = req.body;

    if (grant_limit == null) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'grant_limit is required.' } });
    }

    const limit = parseFloat(grant_limit);
    if (isNaN(limit) || limit <= 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'grant_limit must be a positive number.' } });
    }

    const result = await db.query(
      `UPDATE competitions SET grant_limit = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [limit, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Competition not found.' } });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Set competition grant limit error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update grant limit.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/competitions/:id/add-participant
 * Register a startup as a competition participant
 */
exports.addParticipant = async (req, res) => {
  try {
    const { id } = req.params;
    const { startup_id, force } = req.body;

    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }

    // Check if any evaluation cycles exist for the prototyping phase.
    // If none exist the eligibility gate is skipped so that coordinators can
    // still register participants before the first cycle is set up.
    const cycleCountRes = await db.query(
      `SELECT COUNT(*)::INT AS cnt FROM evaluation_cycles WHERE phase = 'prototyping'`
    );
    const cyclesExist = cycleCountRes.rows[0].cnt > 0;

    let eligible = true;
    let eligibilityInfo = null;

    if (cyclesExist) {
      // Find the best average score this startup achieved across any cycle
      const eligRes = await db.query(
        `SELECT
           ec.id            AS cycle_id,
           ec.label         AS cycle_label,
           ec.passing_mark,
           COUNT(DISTINCT ra.evaluation_period_id)::INT AS periods_evaluated,
           ROUND(AVG(ra.weighted_score)::NUMERIC, 2)    AS avg_score
         FROM evaluation_cycles ec
         JOIN evaluation_periods ep ON ep.cycle_id = ec.id
         LEFT JOIN rubric_assessments ra
           ON ra.evaluation_period_id = ep.id AND ra.startup_id = $1
         WHERE ec.phase = 'prototyping'
         GROUP BY ec.id, ec.label, ec.passing_mark
         ORDER BY AVG(ra.weighted_score) DESC NULLS LAST
         LIMIT 1`,
        [startup_id]
      );

      if (eligRes.rows.length > 0) {
        const row = eligRes.rows[0];
        const avgScore     = row.avg_score !== null ? parseFloat(row.avg_score) : null;
        const passingMark  = parseFloat(row.passing_mark);
        eligible = avgScore !== null && avgScore >= passingMark;
        eligibilityInfo = {
          avg_score:        avgScore,
          passing_mark:     passingMark,
          periods_evaluated: row.periods_evaluated,
          cycle_label:      row.cycle_label,
        };
      } else {
        eligible = false;
        const fallback = await db.query(
          `SELECT label, passing_mark FROM evaluation_cycles WHERE phase = 'prototyping' ORDER BY start_date ASC LIMIT 1`
        );
        eligibilityInfo = {
          avg_score:        null,
          passing_mark:     fallback.rows.length > 0 ? parseFloat(fallback.rows[0].passing_mark) : null,
          periods_evaluated: 0,
          cycle_label:      fallback.rows[0]?.label ?? null,
        };
      }

      // Block ineligible startups unless the coordinator explicitly forces it
      if (!eligible && !force) {
        return res.status(422).json({
          success: false,
          error: {
            code:    'ELIGIBILITY_FAILED',
            message: 'This startup has not met the evaluation passing mark required for competition participation.',
            ...eligibilityInfo,
          },
        });
      }
    }

    const result = await db.query(
      `INSERT INTO competition_participants (competition_id, startup_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING *`,
      [id, startup_id]
    );

    res.json({ success: true, data: result.rows[0] || null, eligible });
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

    // Advance winning startups to Stage 4: Incubation, applying competition's grant limit
    const grantLimit = parseFloat(comp.rows[0].grant_limit || 500000);
    const durationMonths = parseInt(comp.rows[0].incubation_duration_months) || 6;
    await db.query(
      `UPDATE startups
       SET is_competition_winner   = true,
           pipeline_stage          = 4,
           pipeline_status         = 'incubating',
           grant_total             = $2,
           source_competition_id   = $3,
           incubation_end_date     = NOW() + ($4 || ' months')::INTERVAL,
           updated_at              = NOW()
       WHERE id = ANY($1)`,
      [winner_ids, grantLimit, comp.rows[0].id, durationMonths]
    );

    // Mark competition as completed with winners selected
    await db.query(
      `UPDATE competitions SET winners_selected = true, status = 'completed', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    // Auto-create proposal + budget stubs for winners (agreement letter is mentor-generated later)
    const winners = await db.query(
      'SELECT id, user_id, name FROM startups WHERE id = ANY($1)', [winner_ids]
    );
    const DOC_TYPES = ['detailed_proposal', 'budget_list'];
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
        "You've Won — Advancing to Incubation!",
        `Congratulations! Your startup "${w.name}" has been selected as a winner of "${comp.rows[0].name}" and advanced to Incubation. Your document stubs and grant funding are ready.`,
        '/dashboard/innovator?tab=incubation'
      );
    }

    // Advance non-winning participants to Stage 4 (Incubation) as well — all competition
    // participants enter incubation; winners get grant docs, losers get business development access
    const allParticipants = await db.query(
      `SELECT cp.startup_id, s.user_id, s.name, s.pipeline_stage
       FROM competition_participants cp
       JOIN startups s ON s.id = cp.startup_id
       WHERE cp.competition_id = $1 AND cp.startup_id != ALL($2) AND s.pipeline_stage < 4`,
      [id, winner_ids]
    );

    for (const loser of allParticipants.rows) {
      await db.query(
        `UPDATE startups
         SET pipeline_stage        = 4,
             pipeline_status       = 'incubating',
             source_competition_id = $2,
             incubation_end_date   = NOW() + ($3 || ' months')::INTERVAL,
             updated_at            = NOW()
         WHERE id = $1`,
        [loser.startup_id, comp.rows[0].id, durationMonths]
      );

      await createNotificationInternal(
        loser.user_id, 'info',
        "Advancing to Incubation",
        `Your startup "${loser.name}" participated in "${comp.rows[0].name}". Though not selected as a winner this time, you are advancing to the Incubation stage to continue building your business.`,
        '/dashboard/innovator?tab=incubation'
      );
    }

    res.json({ success: true, message: 'Winners selected and all participants advanced to incubation.' });
  } catch (err) {
    console.error('Select winners error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to select winners.' } });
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
 * Coordinator force-assigns an advisor to a startup.
 * Creates/upserts an advisor_connections record so both sides see the assignment.
 */
exports.assignAdvisor = async (req, res) => {
  try {
    const { startup_id, advisor_id, request_id } = req.body;

    if (!startup_id || !advisor_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id and advisor_id are required.' } });
    }

    const advisor = await db.query('SELECT id, full_name, role FROM users WHERE id = $1 AND role = $2', [advisor_id, 'ADV']);
    if (advisor.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Advisor not found.' } });
    }

    const startupRow = await db.query('SELECT * FROM startups WHERE id = $1', [startup_id]);
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }
    const startup = startupRow.rows[0];

    // Clear any previously accepted connection so the unique constraint is clean
    await db.query(
      `UPDATE advisor_connections SET status = 'superseded' WHERE startup_id = $1 AND status = 'accepted'`,
      [startup_id]
    );

    // Upsert a coordinator-assigned connection record so the advisor sees it in their dashboard
    const connResult = await db.query(
      `INSERT INTO advisor_connections (startup_id, advisor_id, requested_by, status, message)
       VALUES ($1, $2, $3, 'accepted', 'Assigned by coordinator')
       ON CONFLICT (startup_id, advisor_id)
       DO UPDATE SET status = 'accepted', responded_at = NOW(), message = 'Assigned by coordinator'
       RETURNING id`,
      [startup_id, advisor_id, req.user.id]
    );
    const connectionId = connResult.rows[0].id;

    // Update startup with both columns so all queries find it consistently
    await db.query(
      'UPDATE startups SET advisor_id = $1, advisor_connection_id = $2, updated_at = NOW() WHERE id = $3',
      [advisor_id, connectionId, startup_id]
    );

    // Mark any pending assignment help request as fulfilled
    const resolveId = request_id || null;
    await db.query(
      `UPDATE advisor_assignment_requests
       SET status = 'fulfilled', fulfilled_by = $1, fulfilled_at = NOW(), updated_at = NOW()
       WHERE startup_id = $2 AND status = 'pending'
         AND ($3::uuid IS NULL OR id = $3::uuid)`,
      [req.user.id, startup_id, resolveId]
    );

    // Notify innovator
    await createNotificationInternal(
      startup.user_id, 'success',
      'Advisor Assigned',
      `The coordinator has assigned ${advisor.rows[0].full_name} as your advisor for "${startup.name}". You can now collaborate on your incubation documents.`,
      '/dashboard/innovator/advisors'
    );

    // Notify advisor
    await createNotificationInternal(
      advisor_id, 'success',
      'New Startup Assigned',
      `You have been assigned by the coordinator to advise "${startup.name}". Check your startups tab to get started.`,
      '/dashboard/advisor?tab=startups'
    );

    res.json({ success: true, data: { ...startup, advisor_id, advisor_connection_id: connectionId } });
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

    // Revoke the coordinator-created connection record too
    await db.query(
      `UPDATE advisor_connections SET status = 'declined', responded_at = NOW()
       WHERE startup_id = $1 AND status = 'accepted' AND message = 'Assigned by coordinator'`,
      [startup_id]
    );

    const result = await db.query(
      'UPDATE startups SET advisor_id = NULL, advisor_connection_id = NULL, updated_at = NOW() WHERE id = $1 RETURNING *',
      [startup_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found.' } });
    }

    // Reopen any fulfilled help request so coordinator knows they still need one
    await db.query(
      `UPDATE advisor_assignment_requests
       SET status = 'pending', fulfilled_by = NULL, fulfilled_at = NULL, updated_at = NOW()
       WHERE startup_id = $1 AND status = 'fulfilled'`,
      [startup_id]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Unassign advisor error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to unassign advisor.' } });
  }
};

/**
 * GET /api/v1/coordinator/profit-reports
 */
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
 * PATCH /api/v1/coordinator/application-window/form-config
 * Body: { student_form_config, staff_form_config }
 * Updates form field configuration on the most recent (active or last) window.
 */
exports.updateFormConfig = async (req, res) => {
  try {
    const { student_form_config, staff_form_config } = req.body;

    const latest = await db.query(
      `SELECT id FROM application_windows ORDER BY created_at DESC LIMIT 1`
    );
    if (latest.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No application window exists yet.' } });
    }

    const windowId = latest.rows[0].id;
    const result = await db.query(
      `UPDATE application_windows
       SET student_form_config = COALESCE($1, student_form_config),
           staff_form_config   = COALESCE($2, staff_form_config),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [
        student_form_config ? JSON.stringify(student_form_config) : null,
        staff_form_config   ? JSON.stringify(staff_form_config)   : null,
        windowId,
      ]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update form config error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update form configuration.' } });
  }
};

/**
 * POST /api/v1/coordinator/application-window
 * Body: { open_date, close_date?, max_projects?, passing_mark?, num_evaluators? }
 * passing_mark   : minimum average score (0–100) for auto-approval. Defaults to 50.
 * num_evaluators : how many mentors to assign per application when it has a single
 *                  application area. For multiple areas the system always assigns 1
 *                  least-loaded mentor per area. Integer 1–10, defaults to 3.
 */
exports.createApplicationWindow = async (req, res) => {
  try {
    const { open_date, close_date, max_projects, passing_mark, num_evaluators } = req.body;
    const coordinatorId = req.user.id;

    if (!open_date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'open_date is required.' } });
    }

    const mark = passing_mark !== undefined ? parseFloat(passing_mark) : 50;
    if (isNaN(mark) || mark < 0 || mark > 100) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'passing_mark must be between 0 and 100.' } });
    }

    const evaluators = num_evaluators !== undefined ? parseInt(num_evaluators, 10) : 3;
    if (isNaN(evaluators) || evaluators < 1 || evaluators > 10) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'num_evaluators must be an integer between 1 and 10.' } });
    }

    // Deactivate any currently active window
    await db.query(`UPDATE application_windows SET is_active = FALSE WHERE is_active = TRUE`);

    const result = await db.query(
      `INSERT INTO application_windows (open_date, close_date, max_projects, passing_mark, num_evaluators, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6)
       RETURNING *`,
      [open_date, close_date || null, max_projects || null, mark, evaluators, coordinatorId]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create application window error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create application window.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/application-window/extend
 * Extends the close_date of the active application window
 * Body: { close_date }
 */
exports.extendApplicationWindow = async (req, res) => {
  try {
    const { close_date } = req.body;

    if (!close_date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'close_date is required.' } });
    }

    const active = await db.query(`SELECT * FROM application_windows WHERE is_active = TRUE LIMIT 1`);
    if (active.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No active application window found.' } });
    }

    const win = active.rows[0];
    if (win.close_date && new Date(close_date) <= new Date(win.close_date)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'New deadline must be later than the current deadline.' } });
    }

    const result = await db.query(
      `UPDATE application_windows SET close_date = $1, updated_at = NOW() WHERE is_active = TRUE RETURNING *`,
      [close_date]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Extend application window error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to extend application window.' } });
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
        a.application_area,
        a.status AS application_status,
        a.created_at AS submitted_at,
        COUNT(ma.id)::int AS mentor_count,
        array_agg(ma.mentor_id)    FILTER (WHERE ma.id IS NOT NULL) AS mentor_ids,
        array_agg(m.full_name)     FILTER (WHERE m.id  IS NOT NULL) AS mentor_names,
        array_agg(ma.application_area) FILTER (WHERE ma.id IS NOT NULL) AS mentor_areas
      FROM innovation_applications a
      LEFT JOIN mentor_assignments ma ON a.id = ma.application_id AND ma.is_active = TRUE
      LEFT JOIN users m ON ma.mentor_id = m.id
      WHERE a.status != 'draft'
      GROUP BY a.id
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

    // Insert new assignment row; if this mentor is already assigned, refresh it
    await db.query(
      `INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (application_id, mentor_id)
       DO UPDATE SET assigned_by = EXCLUDED.assigned_by,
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
        '/dashboard/mentor?tab=assessments'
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

// ─── Advisor Assignment Help Requests ────────────────────────────────────────

/**
 * GET /api/v1/coordinator/advisor-assignment-requests
 */
exports.getAdvisorAssignmentRequests = async (req, res) => {
  try {
    const { status = 'pending' } = req.query;

    const result = await db.query(
      `SELECT aar.*,
              s.name AS startup_name, s.pipeline_stage, s.pipeline_status,
              u.full_name AS innovator_name, u.email AS innovator_email,
              fu.full_name AS fulfilled_by_name,
              (
                SELECT json_agg(json_build_object(
                  'advisor_name', au.full_name,
                  'status', ac.status,
                  'created_at', ac.created_at
                ) ORDER BY ac.created_at DESC)
                FROM advisor_connections ac
                JOIN users au ON au.id = ac.advisor_id
                WHERE ac.startup_id = s.id
              ) AS connection_history
       FROM advisor_assignment_requests aar
       JOIN startups s ON s.id = aar.startup_id
       JOIN users u ON u.id = aar.innovator_id
       LEFT JOIN users fu ON fu.id = aar.fulfilled_by
       WHERE aar.status = $1
       ORDER BY aar.created_at ASC`,
      [status]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get advisor assignment requests error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch requests.' } });
  }
};

/**
 * PATCH /api/v1/coordinator/advisor-assignment-requests/:id/dismiss
 */
exports.dismissAdvisorAssignmentRequest = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE advisor_assignment_requests
       SET status = 'dismissed', fulfilled_by = $1, fulfilled_at = NOW(), updated_at = NOW()
       WHERE id = $2 AND status = 'pending'
       RETURNING *, (SELECT user_id FROM startups WHERE id = startup_id) AS innovator_id,
                   (SELECT name FROM startups WHERE id = startup_id) AS startup_name`,
      [req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found or already resolved.' } });
    }

    const row = result.rows[0];

    await createNotificationInternal(
      row.innovator_id, 'info',
      'Advisor Request Reviewed',
      `The coordinator has reviewed your advisor help request for "${row.startup_name}". Please continue reaching out to advisors directly.`,
      '/dashboard/innovator/advisors'
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Dismiss assignment request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to dismiss request.' } });
  }
};
