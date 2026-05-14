'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Startups in scope for a period (via active mentor assignment) that have not
 * yet submitted a progress report.
 * Reuses the same JOIN pattern as evaluationReminderJob (Task 8).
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
 * Run all three innovator deadline reminder passes.
 *
 * Window design — non-overlapping so each fires exactly once per event
 * per daily run, and no pass duplicates what evaluationReminderJob already
 * sends at the 5-day threshold:
 *
 *   Pass 1 — Application window closing in 3 days
 *     Window: close_date - 3d ≤ NOW() < close_date - 2d
 *     Target: innovators who have a draft application in progress
 *
 *   Pass 2 — Evaluation period ending in 3 days — progress-report reminder
 *     Window: end_date - 3d ≤ NOW() < end_date - 2d
 *     Target: innovators with no progress_report for the period
 *     (evaluationReminderJob fires at 5d; this pass fires at 3d)
 *
 *   Pass 3 — Evaluation period ending in 1 day — urgent progress-report reminder
 *     Window: end_date - 1d ≤ NOW() < end_date
 *     Target: same innovators without a progress report
 */
const processInnovatorDeadlines = async () => {
  // ── Pass 1: Application window closing in 3 days ──────────────────────────
  const closingWindows = await db.query(`
    SELECT id, close_date
    FROM application_windows
    WHERE is_active = TRUE
      AND close_date IS NOT NULL
      AND close_date - INTERVAL '3 days' <= NOW()
      AND close_date - INTERVAL '2 days' >  NOW()
  `);

  for (const win of closingWindows.rows) {
    // Only remind innovators who have started but not yet submitted
    const drafts = await db.query(`
      SELECT DISTINCT u.id AS user_id, a.project_title
      FROM innovation_applications a
      JOIN users u ON u.id = a.user_id
      WHERE a.status = 'draft'
    `);

    for (const d of drafts.rows) {
      await createNotificationInternal(
        d.user_id, 'warning',
        'Application Window Closes in 3 Days',
        `The application window closes in 3 days. You have a draft application ("${d.project_title}") — submit it before the deadline.`,
        '/dashboard/innovator'
      );
    }

    if (drafts.rows.length > 0) {
      logger.info(
        `[InnovatorDeadline] App-window 3-day reminder — ${drafts.rows.length} draft holder(s) notified`
      );
    }
  }

  // ── Pass 2: Evaluation period ending in 3 days ────────────────────────────
  const threeDayPeriods = await db.query(`
    SELECT id, label
    FROM evaluation_periods
    WHERE is_active = TRUE
      AND end_date - INTERVAL '3 days' <= NOW()
      AND end_date - INTERVAL '2 days' >  NOW()
  `);

  for (const period of threeDayPeriods.rows) {
    const { rows: startups } = await getMissingProgressReports(period.id);

    for (const s of startups) {
      await createNotificationInternal(
        s.user_id, 'warning',
        `Progress Report Due in 3 Days: "${period.label}"`,
        `The evaluation period "${period.label}" closes in 3 days. Submit your progress report so your mentor can complete their assessment.`,
        '/dashboard/innovator?tab=evaluations'
      );
    }

    if (startups.length > 0) {
      logger.info(
        `[InnovatorDeadline] 3-day progress-report reminder → "${period.label}" — ${startups.length} innovator(s) notified`
      );
    }
  }

  // ── Pass 3: Evaluation period ending in 1 day — urgent ────────────────────
  const oneDayPeriods = await db.query(`
    SELECT id, label
    FROM evaluation_periods
    WHERE is_active = TRUE
      AND end_date - INTERVAL '1 day' <= NOW()
      AND end_date                    >  NOW()
  `);

  for (const period of oneDayPeriods.rows) {
    const { rows: startups } = await getMissingProgressReports(period.id);

    for (const s of startups) {
      await createNotificationInternal(
        s.user_id, 'error',
        `Progress Report Due TOMORROW: "${period.label}"`,
        `Urgent: The evaluation period "${period.label}" closes tomorrow and you have not submitted a progress report. Submit now to avoid being unreviewed.`,
        '/dashboard/innovator?tab=evaluations'
      );
    }

    if (startups.length > 0) {
      logger.info(
        `[InnovatorDeadline] 1-day urgent progress-report reminder → "${period.label}" — ${startups.length} innovator(s) notified`
      );
    }
  }
};

/**
 * Register the daily innovator deadline cron job.
 * Fires at 08:00 alongside evaluationReminderJob so all reminder
 * notifications arrive together at the start of the working day.
 * Call once from server.js after the server starts listening.
 */
const startInnovatorDeadlineJob = () => {
  cron.schedule('0 8 * * *', async () => {
    logger.info('[InnovatorDeadline] Daily deadline check triggered');
    try {
      await processInnovatorDeadlines();
    } catch (err) {
      logger.error(`[InnovatorDeadline] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[InnovatorDeadline] Cron job registered — runs daily at 08:00');
};

module.exports = { startInnovatorDeadlineJob, processInnovatorDeadlines };
