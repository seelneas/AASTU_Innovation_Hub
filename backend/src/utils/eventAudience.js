const db = require('../config/db');
const { createNotificationInternal } = require('../controllers/notificationController');
const { sendUrgentEventAlert } = require('../services/emailService');

function getAuthUserId(req) {
  return req.user?.user_id || req.user?.id;
}

/**
 * Auto-enroll startups in mandatory events by pipeline stage.
 * When the event is urgent, also sends an email alert to each enrolled user.
 */
async function materializeMandatoryAudience(event) {
  const stages = event.pipeline_stages;
  if (!stages || !Array.isArray(stages) || stages.length === 0) return 0;

  const startups = await db.query(
    `SELECT s.id, s.user_id, s.name, u.email, u.full_name
     FROM startups s
     JOIN users u ON u.id = s.user_id
     WHERE s.pipeline_stage = ANY($1::int[]) AND u.is_active = TRUE`,
    [stages]
  );

  let count = 0;
  for (const s of startups.rows) {
    await db.query(
      `INSERT INTO event_registrations (event_id, user_id, startup_id, registration_type, rsvp_status)
       VALUES ($1, $2, $3, 'mandatory', 'assigned')
       ON CONFLICT (event_id, user_id) DO UPDATE
         SET startup_id = EXCLUDED.startup_id,
             registration_type = 'mandatory',
             rsvp_status = CASE
               WHEN event_registrations.rsvp_status = 'declined' THEN 'assigned'
               ELSE event_registrations.rsvp_status
             END`,
      [event.id, s.user_id, s.id]
    );
    count += 1;

    await createNotificationInternal(
      s.user_id,
      'info',
      'Required event scheduled',
      `You are required to attend "${event.title}" on ${new Date(event.date).toLocaleString()}.`,
      '/dashboard/innovator?tab=events'
    );

    if (event.is_urgent) {
      sendUrgentEventAlert({ email: s.email, full_name: s.full_name }, event).catch((err) =>
        console.error(`[EventEmail] Failed to send urgent alert to ${s.email}:`, err.message)
      );
    }
  }
  return count;
}

/**
 * Returns all active users who should receive an alert for an optional urgent event.
 * Includes innovators with startups in the relevant phase stages, plus all staff.
 */
async function getOptionalUrgentAudience(event) {
  const phaseStages = event.phase === 'incubation' ? [4, 5] : [2, 3];

  const [innovatorsRes, staffRes] = await Promise.all([
    db.query(
      `SELECT DISTINCT u.id, u.email, u.full_name
       FROM users u
       JOIN startups s ON s.user_id = u.id
       WHERE s.pipeline_stage = ANY($1::int[])
         AND u.is_active = TRUE`,
      [phaseStages]
    ),
    db.query(
      `SELECT id, email, full_name
       FROM users
       WHERE role IN ('MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES')
         AND is_active = TRUE`
    ),
  ]);

  const seen = new Set();
  const users = [];
  for (const u of [...innovatorsRes.rows, ...staffRes.rows]) {
    if (!seen.has(u.id)) {
      seen.add(u.id);
      users.push(u);
    }
  }
  return users;
}

module.exports = { getAuthUserId, materializeMandatoryAudience, getOptionalUrgentAudience };
