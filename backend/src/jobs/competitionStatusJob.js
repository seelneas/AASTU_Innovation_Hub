'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Apply all three date-driven competition status rules in a single pass.
 *
 * Rule 1 — upcoming → active
 *   WHERE status = 'upcoming' AND date = CURRENT_DATE
 *   ACTION: SET status = 'active'
 *
 * Rule 2 — overdue without winners → remind coordinators
 *   WHERE status = 'active' AND date < CURRENT_DATE AND winners_selected = FALSE
 *   ACTION: notify all coordinators (no state change; fires daily until resolved)
 *
 * Rule 3 — winners already selected but status not yet closed → auto-complete
 *   WHERE winners_selected = TRUE AND date < CURRENT_DATE AND status != 'completed'
 *   ACTION: SET status = 'completed'
 *
 * Each UPDATE uses WHERE conditions that are naturally idempotent — a second
 * run on the same day is a no-op because the status has already changed.
 */
const processCompetitionStatuses = async () => {
  // ── Rule 1: upcoming → active ─────────────────────────────────────────────
  const activatedResult = await db.query(`
    UPDATE competitions
    SET status = 'active', updated_at = NOW()
    WHERE status = 'upcoming'
      AND date = CURRENT_DATE
    RETURNING id, name
  `);

  for (const comp of activatedResult.rows) {
    logger.info(`[CompetitionStatus] "${comp.name}" (${comp.id}) activated — competition day`);
  }

  // ── Rule 2: overdue active with no winners → notify coordinators ──────────
  const overdueResult = await db.query(`
    SELECT id, name
    FROM competitions
    WHERE status = 'active'
      AND date < CURRENT_DATE
      AND winners_selected = FALSE
  `);

  if (overdueResult.rows.length > 0) {
    const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);

    for (const comp of overdueResult.rows) {
      logger.warn(
        `[CompetitionStatus] "${comp.name}" (${comp.id}) is overdue — winners not yet selected`
      );

      await Promise.all(
        coordinators.rows.map(c =>
          createNotificationInternal(
            c.id,
            'warning',
            `Action Required: Select Winners for "${comp.name}"`,
            `The competition "${comp.name}" has passed its date but winners have not been selected yet. Please select winners to close it.`,
            '/dashboard/coordinator?tab=competitions'
          )
        )
      );
    }

    logger.info(
      `[CompetitionStatus] Sent winner-selection reminders for ${overdueResult.rows.length} ` +
      `overdue competition(s) to ${coordinators.rows.length} coordinator(s)`
    );
  }

  // ── Rule 3: winners selected but status still open → auto-complete ─────────
  const completedResult = await db.query(`
    UPDATE competitions
    SET status = 'completed', updated_at = NOW()
    WHERE winners_selected = TRUE
      AND date < CURRENT_DATE
      AND status != 'completed'
    RETURNING id, name
  `);

  for (const comp of completedResult.rows) {
    logger.info(
      `[CompetitionStatus] "${comp.name}" (${comp.id}) auto-completed — winners already selected`
    );
  }
};

/**
 * Register the daily competition-status cron job.
 * Call once from server.js after the server starts listening.
 */
const startCompetitionStatusJob = () => {
  cron.schedule('0 0 * * *', async () => {
    logger.info('[CompetitionStatus] Daily check triggered');
    try {
      await processCompetitionStatuses();
    } catch (err) {
      logger.error(`[CompetitionStatus] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[CompetitionStatus] Cron job registered — runs daily at midnight');
};

module.exports = { startCompetitionStatusJob, processCompetitionStatuses };
