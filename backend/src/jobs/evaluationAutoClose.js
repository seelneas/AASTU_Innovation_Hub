'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Close all evaluation periods where end_date < NOW() and is_active = TRUE.
 *
 * For each expired period:
 *   1. Set is_active = FALSE  (SELECT FOR UPDATE prevents duplicate processing)
 *   2. Identify non-compliant mentors — those with at least one active mentor-startup
 *      pair that has no rubric_assessments row for this period
 *   3. Send a reminder notification to each non-compliant mentor
 *   4. Send a Y/Z compliance summary to every coordinator
 *
 * Idempotent: the FOR UPDATE re-check skips periods already closed by a concurrent run.
 */
const processEvaluationPeriodClosure = async () => {
  const periodsResult = await db.query(`
    SELECT id, label, phase
    FROM evaluation_periods
    WHERE is_active = TRUE AND end_date < NOW()
  `);

  if (periodsResult.rows.length === 0) return;

  for (const period of periodsResult.rows) {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      // Re-check with a row lock so a second concurrent runner skips this period.
      const recheck = await client.query(
        'SELECT is_active FROM evaluation_periods WHERE id = $1 FOR UPDATE',
        [period.id]
      );
      if (!recheck.rows[0]?.is_active) {
        await client.query('ROLLBACK');
        logger.info(`[EvalAutoClose] Period "${period.label}" already closed — skipping`);
        continue;
      }

      // ── Step 1: deactivate the period ─────────────────────────────────────
      await client.query(
        'UPDATE evaluation_periods SET is_active = FALSE, updated_at = NOW() WHERE id = $1',
        [period.id]
      );
      logger.info(`[EvalAutoClose] Closed evaluation period "${period.label}" (${period.id})`);

      // ── Step 2: build compliance matrix ───────────────────────────────────
      // Every active mentor-startup pair; ra.id is NULL when no assessment was submitted.
      const complianceResult = await client.query(`
        SELECT
          u.id          AS mentor_id,
          u.full_name   AS mentor_name,
          s.id          AS startup_id,
          s.name        AS startup_name,
          ra.id         AS assessment_id
        FROM mentor_assignments ma
        JOIN users u ON u.id = ma.mentor_id
        JOIN innovation_applications ia ON ia.id = ma.application_id
        JOIN startups s ON s.application_id = ia.id
        LEFT JOIN rubric_assessments ra
          ON  ra.startup_id          = s.id
          AND ra.evaluation_period_id = $1
          AND ra.mentor_id           = ma.mentor_id
        WHERE ma.is_active = TRUE
      `, [period.id]);

      await client.query('COMMIT');

      const allPairs      = complianceResult.rows;
      const totalPairs    = allPairs.length;
      const submittedCount = allPairs.filter(r => r.assessment_id !== null).length;

      // ── Step 3: notify non-compliant mentors ──────────────────────────────
      // Group missed pairs by mentor so each mentor gets one notification
      // listing all the startups they forgot to evaluate.
      const mentorMap = new Map();
      for (const row of allPairs.filter(r => r.assessment_id === null)) {
        if (!mentorMap.has(row.mentor_id)) {
          mentorMap.set(row.mentor_id, { name: row.mentor_name, startups: [] });
        }
        mentorMap.get(row.mentor_id).startups.push(row.startup_name);
      }

      for (const [mentorId, { name, startups }] of mentorMap) {
        const startupList = startups.map(s => `"${s}"`).join(', ');
        await createNotificationInternal(
          mentorId,
          'warning',
          `Evaluation Period Closed — Missed Evaluations`,
          `The evaluation period "${period.label}" has closed. You did not submit evaluations for: ${startupList}. Please contact your coordinator.`,
          '/dashboard/mentor?tab=evaluations'
        );
        logger.info(
          `[EvalAutoClose] Reminded mentor ${mentorId} (${name}) — ` +
          `${startups.length} missed evaluation(s) in period "${period.label}"`
        );
      }

      // ── Step 4: notify all coordinators with a summary ────────────────────
      const coordinators   = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
      const nonCompliantCount = mentorMap.size;

      await Promise.all(
        coordinators.rows.map(c =>
          createNotificationInternal(
            c.id,
            'info',
            `Evaluation Period Closed: ${period.label}`,
            `Period "${period.label}" closed. ${submittedCount}/${totalPairs} evaluations completed. ` +
            `${nonCompliantCount} mentor(s) did not complete all evaluations.`,
            '/dashboard/coordinator?tab=evaluations'
          )
        )
      );

      logger.info(
        `[EvalAutoClose] Period "${period.label}" complete — ` +
        `${submittedCount}/${totalPairs} submitted, ` +
        `${nonCompliantCount} non-compliant mentor(s), ` +
        `${coordinators.rows.length} coordinator(s) notified`
      );
    } catch (err) {
      await client.query('ROLLBACK');
      logger.error(
        `[EvalAutoClose] Error processing period "${period.label}" (${period.id}): ${err.message}`
      );
    } finally {
      client.release();
    }
  }
};

/**
 * Register the daily-midnight cron job.
 * Call once from server.js after the server starts listening.
 */
const startEvaluationAutoCloseJob = () => {
  cron.schedule('0 0 * * *', async () => {
    logger.info('[EvalAutoClose] Daily check triggered');
    try {
      await processEvaluationPeriodClosure();
    } catch (err) {
      logger.error(`[EvalAutoClose] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[EvalAutoClose] Cron job registered — runs daily at midnight');
};

module.exports = { startEvaluationAutoCloseJob, processEvaluationPeriodClosure };
