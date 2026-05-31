'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { sendEventReminder } = require('../services/emailService');

/**
 * Query urgent events happening in the 23-25 hour window from now
 * whose registrants have not yet received a reminder email.
 * Uses the 2-hour window so the job fires reliably even if a run is delayed.
 */
async function sendPendingReminders() {
  const result = await db.query(`
    SELECT
      er.id            AS registration_id,
      er.user_id,
      u.email,
      u.full_name,
      e.id             AS event_id,
      e.title,
      e.date,
      e.location,
      e.description
    FROM event_registrations er
    JOIN events e ON e.id = er.event_id
    JOIN users u ON u.id = er.user_id
    WHERE e.is_urgent = TRUE
      AND e.date BETWEEN NOW() + INTERVAL '23 hours'
                     AND NOW() + INTERVAL '25 hours'
      AND er.reminder_email_sent_at IS NULL
      AND u.is_active = TRUE
  `);

  if (result.rows.length === 0) return;

  logger.info(`[EventReminder] Sending reminders for ${result.rows.length} registration(s)`);

  for (const row of result.rows) {
    try {
      await sendEventReminder(
        { email: row.email, full_name: row.full_name },
        {
          title: row.title,
          date: row.date,
          location: row.location,
          description: row.description,
        }
      );

      await db.query(
        `UPDATE event_registrations SET reminder_email_sent_at = NOW() WHERE id = $1`,
        [row.registration_id]
      );

      logger.info(`[EventReminder] Reminder sent to ${row.email} for event "${row.title}"`);
    } catch (err) {
      logger.error(`[EventReminder] Failed to send reminder to ${row.email}: ${err.message}`);
    }
  }
}

/**
 * Register the hourly event reminder cron job.
 * Call once from server.js after the server starts listening.
 */
const startEventReminderJob = () => {
  cron.schedule('0 * * * *', async () => {
    logger.info('[EventReminder] Hourly check running');
    try {
      await sendPendingReminders();
    } catch (err) {
      logger.error(`[EventReminder] Unhandled error: ${err.message}`);
    }
  });

  logger.info('[EventReminder] Cron job registered — runs every hour');
};

module.exports = { startEventReminderJob };
