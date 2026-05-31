const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');
const { getAuthUserId, materializeMandatoryAudience, getOptionalUrgentAudience } = require('../utils/eventAudience');
const { sendUrgentEventAlert } = require('../services/emailService');

const STAGE_LABELS = {
  2: 'Prototyping',
  3: 'Competition',
  4: 'Incubation',
  5: 'Graduated',
};

async function resolveStartupIdForUser(userId, startupId) {
  if (startupId) return startupId;
  const row = await db.query(
    `SELECT id FROM startups WHERE user_id = $1 ORDER BY pipeline_stage DESC NULLS LAST LIMIT 1`,
    [userId]
  );
  return row.rows[0]?.id || null;
}

function mapEventRow(row) {
  return {
    ...row,
    registration_count: parseInt(row.registration_count, 10) || 0,
    mandatory_count: parseInt(row.mandatory_count, 10) || 0,
    present_count: parseInt(row.present_count, 10) || 0,
    pipeline_stages: row.pipeline_stages || [],
  };
}

/**
 * GET /api/v1/events
 */
exports.listEvents = async (req, res) => {
  try {
    const { phase } = req.query;
    const userId = getAuthUserId(req);

    let query = `
      SELECT e.*, u.full_name AS organizer_name,
             COUNT(DISTINCT er.id) AS registration_count,
             COUNT(DISTINCT er.id) FILTER (WHERE er.registration_type = 'mandatory') AS mandatory_count,
             COUNT(DISTINCT ea.id) FILTER (WHERE ea.status = 'present') AS present_count,
             er_me.id AS my_registration_id,
             er_me.registration_type AS my_registration_type,
             er_me.rsvp_status AS my_rsvp_status,
             er_me.needs_bus AS my_needs_bus,
             er_me.contact_phone AS my_contact_phone,
             er_me.acknowledged_at AS my_acknowledged_at,
             ea_me.status AS my_attendance_status,
             s_me.pipeline_stage AS my_pipeline_stage
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN event_registrations er ON er.event_id = e.id
      LEFT JOIN event_attendance ea ON ea.event_id = e.id
      LEFT JOIN event_registrations er_me ON er_me.event_id = e.id AND er_me.user_id = $1
      LEFT JOIN LATERAL (
        SELECT pipeline_stage FROM startups WHERE user_id = $1 ORDER BY pipeline_stage DESC NULLS LAST LIMIT 1
      ) s_me ON TRUE
      LEFT JOIN event_attendance ea_me ON ea_me.event_id = e.id AND ea_me.user_id = $1
    `;
    const params = [userId || null];
    if (phase) {
      params.push(phase);
      query += ` WHERE e.phase = $${params.length}`;
    }
    query += ` GROUP BY e.id, u.full_name, er_me.id, er_me.registration_type, er_me.rsvp_status,
               er_me.needs_bus, er_me.contact_phone, er_me.acknowledged_at, ea_me.status, s_me.pipeline_stage
               ORDER BY e.date ASC`;

    const result = await db.query(query, params);
    const data = result.rows.map((r) => {
      const stages = r.pipeline_stages || [];
      const myStage = r.my_pipeline_stage != null ? Number(r.my_pipeline_stage) : null;
      const mandatoryByAudience =
        r.audience_mode === 'mandatory' && myStage != null && stages.length > 0 && stages.includes(myStage);
      return {
        ...mapEventRow(r),
        is_mandatory_for_me: r.my_registration_type === 'mandatory' || mandatoryByAudience,
        is_registered: Boolean(r.my_registration_id),
      };
    });
    res.json({ success: true, data });
  } catch (err) {
    console.error('List events error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch events.' } });
  }
};

/**
 * POST /api/v1/events
 */
exports.createEvent = async (req, res) => {
  try {
    const {
      title, description, event_type, phase, date, location, max_attendees,
      rubric_id, audience_mode, pipeline_stages, requires_bus, is_urgent,
    } = req.body;
    const organizerId = getAuthUserId(req);

    if (!title || !event_type || !phase || !date) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'title, event_type, phase, and date are required.' },
      });
    }

    const mode = audience_mode === 'mandatory' ? 'mandatory' : 'optional';
    const stages = Array.isArray(pipeline_stages)
      ? pipeline_stages.map(Number).filter((n) => n >= 2 && n <= 5)
      : [];

    if (mode === 'mandatory' && stages.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Select at least one pipeline stage for mandatory events.' },
      });
    }

    const urgent = Boolean(is_urgent);

    const result = await db.query(
      `INSERT INTO events (
         title, description, event_type, phase, date, location, organizer_id,
         max_attendees, rubric_id, audience_mode, pipeline_stages, requires_bus, is_urgent
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        title, description || null, event_type, phase, date, location || null, organizerId,
        max_attendees || null, rubric_id || null,
        mode, stages, Boolean(requires_bus), urgent,
      ]
    );

    const event = result.rows[0];
    let enrolled = 0;
    if (mode === 'mandatory') {
      // materializeMandatoryAudience sends email alerts internally when event.is_urgent
      enrolled = await materializeMandatoryAudience(event);
    } else if (urgent) {
      // Optional urgent event: email all users in the relevant phase audience
      const audience = await getOptionalUrgentAudience(event);
      await Promise.allSettled(
        audience.map((u) =>
          sendUrgentEventAlert(u, event).catch((err) =>
            console.error(`[EventEmail] Failed to send urgent alert to ${u.email}:`, err.message)
          )
        )
      );
    }

    res.status(201).json({
      success: true,
      data: { ...event, pipeline_stages: stages, mandatory_enrolled: enrolled },
    });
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
      `SELECT er.*, u.full_name, u.email, u.role, s.name AS startup_name, s.pipeline_stage
       FROM event_registrations er
       JOIN users u ON er.user_id = u.id
       LEFT JOIN startups s ON er.startup_id = s.id
       WHERE er.event_id = $1
       ORDER BY er.registration_type DESC, u.full_name ASC`,
      [id]
    );

    res.json({
      success: true,
      data: { ...event.rows[0], pipeline_stages: event.rows[0].pipeline_stages || [], registrations: registrations.rows },
    });
  } catch (err) {
    console.error('Get event error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch event.' } });
  }
};

/**
 * POST /api/v1/events/:id/register
 */
exports.registerForEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = getAuthUserId(req);
    const { needs_bus, contact_phone } = req.body;

    const event = await db.query('SELECT * FROM events WHERE id = $1', [id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found.' } });
    }

    const ev = event.rows[0];
    const startup = await db.query(
      'SELECT id, pipeline_stage FROM startups WHERE user_id = $1 ORDER BY pipeline_stage DESC LIMIT 1',
      [userId]
    );
    const startupRow = startup.rows[0];
    const startupId = startupRow?.id || null;

    if (ev.audience_mode === 'mandatory') {
      const stages = ev.pipeline_stages || [];
      if (!startupId || !stages.includes(Number(startupRow.pipeline_stage))) {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'You are not in the target audience for this required event.' },
        });
      }

      await db.query(
        `INSERT INTO event_registrations (
           event_id, user_id, startup_id, registration_type, rsvp_status, needs_bus, contact_phone, acknowledged_at
         ) VALUES ($1, $2, $3, 'mandatory', 'confirmed', $4, $5, NOW())
         ON CONFLICT (event_id, user_id) DO UPDATE SET
           startup_id = COALESCE(EXCLUDED.startup_id, event_registrations.startup_id),
           registration_type = 'mandatory',
           rsvp_status = 'confirmed',
           needs_bus = EXCLUDED.needs_bus,
           contact_phone = COALESCE(EXCLUDED.contact_phone, event_registrations.contact_phone),
           acknowledged_at = NOW()`,
        [id, userId, startupId, Boolean(needs_bus), contact_phone || null]
      );

      return res.json({ success: true, message: 'Attendance confirmed for required event.' });
    }

    if (ev.max_attendees) {
      const countResult = await db.query(
        'SELECT COUNT(*) FROM event_registrations WHERE event_id = $1',
        [id]
      );
      if (parseInt(countResult.rows[0].count, 10) >= ev.max_attendees) {
        return res.status(400).json({ success: false, error: { code: 'CAPACITY_FULL', message: 'This event has reached its maximum capacity.' } });
      }
    }

    await db.query(
      `INSERT INTO event_registrations (
         event_id, user_id, startup_id, registration_type, rsvp_status, needs_bus, contact_phone
       ) VALUES ($1, $2, $3, 'rsvp', 'confirmed', $4, $5)
       ON CONFLICT (event_id, user_id) DO UPDATE
         SET rsvp_status = 'confirmed',
             needs_bus = EXCLUDED.needs_bus,
             contact_phone = EXCLUDED.contact_phone,
             startup_id = COALESCE(EXCLUDED.startup_id, event_registrations.startup_id)`,
      [id, userId, startupId, Boolean(needs_bus), contact_phone || null]
    );

    res.json({ success: true, message: 'Registered for event successfully.' });
  } catch (err) {
    console.error('Register for event error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to register for event.' } });
  }
};

/**
 * DELETE /api/v1/events/:id/register
 */
exports.cancelRegistration = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = getAuthUserId(req);

    const reg = await db.query(
      'SELECT registration_type FROM event_registrations WHERE event_id = $1 AND user_id = $2',
      [id, userId]
    );
    if (reg.rows.length > 0 && reg.rows[0].registration_type === 'mandatory') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Required events cannot be cancelled. Contact the coordinator if you need an excused absence.' },
      });
    }

    await db.query('DELETE FROM event_registrations WHERE event_id = $1 AND user_id = $2', [id, userId]);
    res.json({ success: true, message: 'Registration cancelled.' });
  } catch (err) {
    console.error('Cancel registration error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to cancel registration.' } });
  }
};

/**
 * POST /api/v1/events/:id/acknowledge
 */
exports.acknowledgeEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = getAuthUserId(req);

    const result = await db.query(
      `UPDATE event_registrations
       SET acknowledged_at = NOW(), rsvp_status = CASE WHEN rsvp_status = 'assigned' THEN 'confirmed' ELSE rsvp_status END
       WHERE event_id = $1 AND user_id = $2 AND registration_type = 'mandatory'
       RETURNING *`,
      [id, userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No required registration found for this event.' } });
    }
    res.json({ success: true, message: 'Attendance requirement acknowledged.' });
  } catch (err) {
    console.error('Acknowledge event error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to acknowledge event.' } });
  }
};

/**
 * GET /api/v1/events/:id/attendance-roster
 */
exports.getAttendanceRoster = async (req, res) => {
  try {
    const { id } = req.params;

    const event = await db.query('SELECT * FROM events WHERE id = $1', [id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found.' } });
    }

    const roster = await db.query(
      `SELECT
         er.user_id,
         COALESCE(er.startup_id, sp.id) AS startup_id,
         er.registration_type,
         er.rsvp_status,
         er.needs_bus,
         er.contact_phone,
         er.acknowledged_at,
         u.full_name,
         u.email,
         COALESCE(s.name, sp.name) AS startup_name,
         COALESCE(s.pipeline_stage, sp.pipeline_stage) AS pipeline_stage,
         ea.status AS attendance_status,
         ea.on_bus,
         ea.called,
         ea.notes,
         ea.checked_in_at
       FROM event_registrations er
       JOIN users u ON er.user_id = u.id
       LEFT JOIN startups s ON s.id = er.startup_id
       LEFT JOIN LATERAL (
         SELECT id, name, pipeline_stage
         FROM startups
         WHERE user_id = er.user_id
         ORDER BY pipeline_stage DESC NULLS LAST
         LIMIT 1
       ) sp ON er.startup_id IS NULL
       LEFT JOIN event_attendance ea ON ea.event_id = er.event_id AND ea.user_id = er.user_id
       WHERE er.event_id = $1
       ORDER BY er.registration_type DESC, COALESCE(s.name, sp.name) ASC NULLS LAST, u.full_name ASC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        event: { ...event.rows[0], pipeline_stages: event.rows[0].pipeline_stages || [] },
        roster: roster.rows.map((r) => ({
          ...r,
          pipeline_stage_label: STAGE_LABELS[r.pipeline_stage] || `Stage ${r.pipeline_stage}`,
        })),
      },
    });
  } catch (err) {
    console.error('Get attendance roster error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch attendance roster.' } });
  }
};

/**
 * PATCH /api/v1/events/:id/attendance
 * Body: { records: [{ startup_id, user_id, status, on_bus?, called?, notes? }] }
 */
exports.updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { records } = req.body;
    const coordinatorId = getAuthUserId(req);

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'records[] is required.' } });
    }

    const event = await db.query('SELECT id FROM events WHERE id = $1', [id]);
    if (event.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Event not found.' } });
    }

    let savedCount = 0;
    const skipped = [];

    for (const r of records) {
      if (!r.user_id || !r.status) continue;

      const startupId = await resolveStartupIdForUser(r.user_id, r.startup_id);
      if (!startupId) {
        skipped.push(r.user_id);
        continue;
      }

      const status = ['present', 'absent', 'excused'].includes(r.status) ? r.status : 'absent';

      await db.query(
        `INSERT INTO event_attendance (
           event_id, startup_id, user_id, status, needs_bus, on_bus, called, notes,
           checked_in_at, checked_in_by, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,NOW())
         ON CONFLICT (event_id, startup_id) DO UPDATE SET
           user_id = EXCLUDED.user_id,
           status = EXCLUDED.status,
           needs_bus = EXCLUDED.needs_bus,
           on_bus = EXCLUDED.on_bus,
           called = EXCLUDED.called,
           notes = EXCLUDED.notes,
           checked_in_at = NOW(),
           checked_in_by = EXCLUDED.checked_in_by,
           updated_at = NOW()`,
        [
          id,
          startupId,
          r.user_id,
          status,
          Boolean(r.needs_bus),
          r.on_bus ?? null,
          Boolean(r.called),
          r.notes || null,
          coordinatorId,
        ]
      );

      await db.query(
        `UPDATE event_registrations
         SET startup_id = COALESCE(startup_id, $3)
         WHERE event_id = $1 AND user_id = $2`,
        [id, r.user_id, startupId]
      );

      savedCount += 1;

      if (status === 'absent') {
        await createNotificationInternal(
          r.user_id,
          'warning',
          'Missed required event',
          'You were marked absent for a program event. Please contact the IIC coordinator.',
          '/dashboard/innovator?tab=events'
        );
      }
    }

    if (savedCount === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: skipped.length > 0
            ? 'Could not save: some registrants have no linked startup profile.'
            : 'No valid attendance records to save.',
        },
      });
    }

    res.json({ success: true, message: 'Attendance saved.', saved_count: savedCount });
  } catch (err) {
    console.error('Update attendance error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to save attendance.' } });
  }
};

