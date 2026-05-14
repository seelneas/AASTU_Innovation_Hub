'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Non-compliant mentor query: returns one row per mentor who has at least one
 * startup they haven't assessed for the given period.
 */
const getNonCompliantMentors = (periodId) =>
  db.query(`
    SELECT DISTINCT u.id AS mentor_id, u.full_name AS mentor_name
    FROM mentor_assignments ma
    JOIN users u ON u.id = ma.mentor_id
    JOIN innovation_applications ia ON ia.id = ma.application_id
    JOIN startups s ON s.application_id = ia.id
    WHERE ma.is_active = TRUE
      AND NOT EXISTS (
        SELECT 1 FROM rubric_assessments ra
        WHERE ra.startup_id          = s.id
          AND ra.evaluation_period_id = $1
          AND ra.mentor_id            = ma.mentor_id
      )
  `, [periodId]);

/**
 * Startups in scope for a period (via active mentor assignment) that have not
 * yet submitted a progress report.
 */
const getMissingProgressReports = (periodId) =>
  db.query(`
    SELECT DISTINCT s.id AS startup_id, s.user_id, s.name AS startup_name
    FROM startups s
    JOIN innovation_applications ia ON ia.id = s.application_id
    JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.is_active = TRUE
    WHERE NOT EXISTS (
      SELECT 1 FROM progress_reports pr
      WHERE pr.startup_id          = s.id
        AND pr.evaluation_period_id = $1
    )
  `, [periodId]);

/**
 * Run all three daily reminder passes in a single function.
 *
 * Each window is non-overlapping so a mentor/innovator receives exactly one
 * notification per threshold per period (assuming daily execution):
 *
 *   Pass 1 — 3-day mentor reminder
 *     Window: end_date - 3d ≤ NOW() < end_date - 2d
 *
 *   Pass 2 — 1-day urgent mentor reminder
 *     Window: end_date - 1d ≤ NOW() < end_date
 *
 *   Pass 3 — 5-day innovator progress-report reminder
 *     Window: end_date - 5d ≤ NOW() < end_date - 4d
 */
const processEvaluationReminders = async () => {
  // ── Pass 1: 3-day mentor reminder ─────────────────────────────────────────
  const threeDayPeriods = await db.query(`
    SELECT id, label
    FROM evaluation_periods
    WHERE is_active = TRUE
      AND end_date - INTERVAL '3 days' <= NOW()
      AND end_date - INTERVAL '2 days' >  NOW()
  `);

  for (const period of threeDayPeriods.rows) {
    const { rows: mentors } = await getNonCompliantMentors(period.id);

    for (const m of mentors) {
      await createNotificationInternal(
        m.mentor_id, 'warning',
        `Evaluation Due in 3 Days: "${period.label}"`,
        `The evaluation period "${period.label}" closes in 3 days. Please submit your rubric assessments before the deadline.`,
        '/dashboard/mentor?tab=evaluations'
      );
    }

    if (mentors.length > 0) {
      logger.info(
        `[EvalReminder] 3-day reminder → "${period.label}" — ${mentors.length} mentor(s) notified`
      );
    }
  }

  // ── Pass 2: 1-day urgent mentor reminder ──────────────────────────────────
  const oneDayPeriods = await db.query(`
    SELECT id, label
    FROM evaluation_periods
    WHERE is_active = TRUE
      AND end_date - INTERVAL '1 day' <= NOW()
      AND end_date                    >  NOW()
  `);

  for (const period of oneDayPeriods.rows) {
    const { rows: mentors } = await getNonCompliantMentors(period.id);

    for (const m of mentors) {
      await createNotificationInternal(
        m.mentor_id, 'error',
        `Evaluation Due TOMORROW: "${period.label}"`,
        `Urgent: The evaluation period "${period.label}" closes tomorrow. Submit your rubric assessments now to avoid being marked non-compliant.`,
        '/dashboard/mentor?tab=evaluations'
      );
    }

    if (mentors.length > 0) {
      logger.info(
        `[EvalReminder] 1-day urgent reminder → "${period.label}" — ${mentors.length} mentor(s) notified`
      );
    }
  }

  // ── Pass 3: 5-day innovator progress-report reminder ──────────────────────
  const fiveDayPeriods = await db.query(`
    SELECT id, label
    FROM evaluation_periods
    WHERE is_active = TRUE
      AND end_date - INTERVAL '5 days' <= NOW()
      AND end_date - INTERVAL '4 days' >  NOW()
  `);

  for (const period of fiveDayPeriods.rows) {
    const { rows: startups } = await getMissingProgressReports(period.id);

    for (const s of startups) {
      await createNotificationInternal(
        s.user_id, 'warning',
        `Progress Report Due in 5 Days: "${period.label}"`,
        `The evaluation period "${period.label}" closes in 5 days. Please submit your progress report so your mentor can complete their evaluation.`,
        '/dashboard/innovator?tab=evaluations'
      );
    }

    if (startups.length > 0) {
      logger.info(
        `[EvalReminder] 5-day progress-report reminder → "${period.label}" — ${startups.length} innovator(s) notified`
      );
    }
  }
};

/**
 * Register the daily reminder cron job.
 * Fires at 08:00 so notifications arrive at the start of the working day.
 * Call once from server.js after the server starts listening.
 */
const startEvaluationReminderJob = () => {
  cron.schedule('0 8 * * *', async () => {
    logger.info('[EvalReminder] Daily reminder check triggered');
    try {
      await processEvaluationReminders();
    } catch (err) {
      logger.error(`[EvalReminder] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[EvalReminder] Cron job registered — runs daily at 08:00');
};

module.exports = { startEvaluationReminderJob, processEvaluationReminders };
