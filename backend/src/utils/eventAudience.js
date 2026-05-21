const db = require('../config/db');
const { createNotificationInternal } = require('../controllers/notificationController');

function getAuthUserId(req) {
  return req.user?.user_id || req.user?.id;
}

/**
 * Auto-enroll startups in mandatory events by pipeline stage.
 */
async function materializeMandatoryAudience(event) {
  const stages = event.pipeline_stages;
  if (!stages || !Array.isArray(stages) || stages.length === 0) return 0;

  const startups = await db.query(
    `SELECT id, user_id, name FROM startups WHERE pipeline_stage = ANY($1::int[])`,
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
  }
  return count;
}

module.exports = { getAuthUserId, materializeMandatoryAudience };
