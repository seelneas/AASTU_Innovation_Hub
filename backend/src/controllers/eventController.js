const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');

/**
 * GET /api/v1/events
 */
exports.listEvents = async (req, res) => {
  try {
    const { phase } = req.query;
    let query = `
      SELECT e.*, u.full_name AS organizer_name,
             COUNT(DISTINCT er.id) AS registration_count
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN event_registrations er ON er.event_id = e.id
    `;
    const params = [];
    if (phase) {
      params.push(phase);
      query += ` WHERE e.phase = $1`;
    }
    query += ` GROUP BY e.id, u.full_name ORDER BY e.date ASC`;
    const result = await db.query(query, params);
    res.json({ success: true, data: result.rows.map(r => ({ ...r, registration_count: parseInt(r.registration_count) })) });
  } catch (err) {
    console.error('List events error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch events.' } });
  }
};

/**
 * POST /api/v1/events
 * Coordinator or mentor creates an event
 */
exports.createEvent = async (req, res) => {
  try {
    const { title, description, event_type, phase, date, location, max_attendees, is_demo_day, rubric_id } = req.body;
    const organizerId = req.user.id;

    if (!title || !event_type || !phase || !date) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'title, event_type, phase, and date are required.' } });
    }

    const result = await db.query(
      `INSERT INTO events (title, description, event_type, phase, date, location, organizer_id, max_attendees, is_demo_day, rubric_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [title, description || null, event_type, phase, date, location || null, organizerId,
       max_attendees || null, is_demo_day || false, rubric_id || null]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create event.' } });
  }
};

/**
 * GET /api/v1/events/:id
 */
exports.getEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const event = await db.query(
      `SELECT e.*, u.full_name AS organizer_name, r.name AS rubric_name
       FROM events e
       LEFT JOIN users u ON e.organizer_id = u.id
       LEFT JOIN evaluation_rubrics r ON e.rubric_id = r.id
       WHERE e.id = $1`,
      [id]
    );
    if (event.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found.' } });
    }

    const registrations = await db.query(
      `SELECT er.user_id, u.full_name, u.email, u.role FROM event_registrations er JOIN users u ON er.user_id = u.id WHERE er.event_id = $1`,
      [id]
    );

    res.json({ success: true, data: { ...event.rows[0], registrations: registrations.rows } });
  } catch (err) {
    console.error('Get event error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch event.' } });
  }
};

/**
 * POST /api/v1/events/:id/register
 * Innovator or mentor registers for an event
 */
exports.registerForEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const event = await db.query('SELECT * FROM events WHERE id = $1', [id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found.' } });
    }

    if (event.rows[0].max_attendees) {
      const countResult = await db.query('SELECT COUNT(*) FROM event_registrations WHERE event_id = $1', [id]);
      if (parseInt(countResult.rows[0].count) >= event.rows[0].max_attendees) {
        return res.status(400).json({ success: false, error: { code: 'CAPACITY_FULL', message: 'This event has reached its maximum capacity.' } });
      }
    }

    await db.query(
      `INSERT INTO event_registrations (event_id, user_id) VALUES ($1, $2) ON CONFLICT (event_id, user_id) DO NOTHING`,
      [id, userId]
    );

    res.json({ success: true, message: 'Registered for event successfully.' });
  } catch (err) {
    console.error('Register for event error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to register for event.' } });
  }
};

/**
 * DELETE /api/v1/events/:id/register
 * Cancel registration
 */
exports.cancelRegistration = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    await db.query('DELETE FROM event_registrations WHERE event_id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, message: 'Registration cancelled.' });
  } catch (err) {
    console.error('Cancel registration error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to cancel registration.' } });
  }
};

/**
 * PATCH /api/v1/events/:id/demo-results
 * Coordinator submits demo day scores and selects winners (top 10)
 * Body: { results: [{ startup_id, rank, total_score, judge_notes, is_winner }] }
 */
exports.submitDemoResults = async (req, res) => {
  try {
    const { id } = req.params;
    const { results } = req.body;

    if (!Array.isArray(results) || results.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'results[] is required.' } });
    }

    const winners = results.filter(r => r.is_winner);
    if (winners.length > 10) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Cannot select more than 10 winners.' } });
    }

    const event = await db.query('SELECT * FROM events WHERE id = $1', [id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found.' } });
    }

    // Upsert demo day results for each startup
    for (const r of results) {
      await db.query(
        `INSERT INTO demo_day_results (event_id, startup_id, rank, total_score, judge_notes, is_winner)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (event_id, startup_id) DO UPDATE
           SET rank = $3, total_score = $4, judge_notes = $5, is_winner = $6`,
        [id, r.startup_id, r.rank || null, r.total_score || null, r.judge_notes || null, r.is_winner || false]
      );
    }

    // All participants advance to incubation; winners get is_competition_winner = TRUE
    const winnerIds = winners.map(r => r.startup_id);
    const nonWinnerIds = results.filter(r => !r.is_winner).map(r => r.startup_id);

    if (winnerIds.length > 0) {
      const winnerRows = await db.query(
        `UPDATE startups SET pipeline_stage = 4, pipeline_status = 'incubating', is_competition_winner = TRUE, updated_at = NOW()
         WHERE id = ANY($1) RETURNING id, user_id, name`,
        [winnerIds]
      );
      for (const s of winnerRows.rows) {
        await createNotificationInternal(
          s.user_id, 'success',
          'Demo Day Winner — Advanced to Incubation!',
          `Congratulations! "${s.name}" has been selected as a Demo Day winner and is now advancing to the Incubation stage.`,
          '/dashboard/innovator'
        );
      }
    }

    if (nonWinnerIds.length > 0) {
      const nonWinnerRows = await db.query(
        `UPDATE startups SET pipeline_stage = 4, pipeline_status = 'incubating', is_competition_winner = FALSE, updated_at = NOW()
         WHERE id = ANY($1) RETURNING id, user_id, name`,
        [nonWinnerIds]
      );
      for (const s of nonWinnerRows.rows) {
        await createNotificationInternal(
          s.user_id, 'info',
          'Demo Day Complete — Advanced to Incubation',
          `Demo Day results are in. "${s.name}" has advanced to the Incubation stage. Business development opportunities are now available.`,
          '/dashboard/innovator'
        );
      }
    }

    res.json({ success: true, message: 'Demo Day results recorded successfully.', winners_count: winnerIds.length });
  } catch (err) {
    console.error('Submit demo results error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit demo results.' } });
  }
};

/**
 * GET /api/v1/events/:id/demo-results
 * Get demo day results for an event
 */
exports.getDemoResults = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT dr.*, s.name AS startup_name, s.founder_name, s.department
       FROM demo_day_results dr
       JOIN startups s ON dr.startup_id = s.id
       WHERE dr.event_id = $1
       ORDER BY dr.rank ASC NULLS LAST, dr.total_score DESC NULLS LAST`,
      [id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get demo results error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch demo results.' } });
  }
};
