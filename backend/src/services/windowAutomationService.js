'use strict';

const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Examine all active application windows. For any that have expired (NOW > close_date)
 * or are full (submission_count >= max_projects):
 *
 *   1. Deactivate the window  (is_active = FALSE)
 *   2. Promote every approved application that has no startup yet →
 *        stage 2 / 'prototyping' startup record
 *   3. Notify each promoted innovator
 *   4. Notify all coordinators with a summary
 *
 * Idempotency guarantees:
 *   - SELECT FOR UPDATE on the window row serialises concurrent automation runs.
 *   - NOT EXISTS subquery filters applications that already have a startup.
 *   - INSERT … ON CONFLICT (application_id) DO NOTHING provides a final DB-level guard.
 *   - Already-closed windows are skipped via the is_active re-check inside the transaction.
 */
const processWindowClosure = async () => {
  const windowsResult = await db.query(`
    SELECT w.id, w.close_date, w.max_projects
    FROM application_windows w
    WHERE w.is_active = TRUE
      AND (
        (w.close_date IS NOT NULL AND NOW() > w.close_date)
        OR (
          w.max_projects IS NOT NULL
          AND (
            SELECT COUNT(*) FROM innovation_applications WHERE status != 'draft'
          ) >= w.max_projects
        )
      )
  `);

  if (windowsResult.rows.length === 0) return;

  for (const win of windowsResult.rows) {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      // Re-check with a row lock — prevents a second concurrent run from
      // processing the same window after we already closed it.
      const recheck = await client.query(
        'SELECT is_active FROM application_windows WHERE id = $1 FOR UPDATE',
        [win.id]
      );
      if (!recheck.rows[0]?.is_active) {
        await client.query('ROLLBACK');
        logger.info(`[WindowAutomation] Window ${win.id} already closed — skipping`);
        continue;
      }

      // ── Step 1: deactivate the window ─────────────────────────────────────
      await client.query(
        'UPDATE application_windows SET is_active = FALSE, updated_at = NOW() WHERE id = $1',
        [win.id]
      );
      logger.info(`[WindowAutomation] Closed application window ${win.id}`);

      // ── Step 2: find approved applications with no startup yet ────────────
      // FOR UPDATE OF a locks the application rows so a concurrent coordinator
      // action cannot race us to create the same startup.
      const appsResult = await client.query(`
        SELECT a.id, a.user_id, a.project_title, a.full_name, a.department, u.email
        FROM innovation_applications a
        JOIN users u ON a.user_id = u.id
        WHERE a.status = 'approved'
          AND NOT EXISTS (SELECT 1 FROM startups s WHERE s.application_id = a.id)
        FOR UPDATE OF a
      `);

      let promotedCount = 0;
      const promotedApps = [];

      for (const app of appsResult.rows) {
        // ── Step 3: create startup ───────────────────────────────────────────
        const insertResult = await client.query(
          `INSERT INTO startups
             (user_id, application_id, name, founder_name, department, email,
              pipeline_stage, pipeline_status)
           VALUES ($1, $2, $3, $4, $5, $6, 2, 'prototyping')
           ON CONFLICT (application_id) DO NOTHING
           RETURNING id`,
          [app.user_id, app.id, app.project_title, app.full_name, app.department, app.email]
        );

        if (insertResult.rows.length > 0) {
          promotedCount++;
          promotedApps.push(app);
          logger.info(
            `[WindowAutomation] Promoted application ${app.id} ("${app.project_title}") → startup ${insertResult.rows[0].id}`
          );
        }
      }

      await client.query('COMMIT');

      // ── Step 4a: notify each promoted innovator ────────────────────────────
      // Runs outside the transaction so notification inserts don't block it.
      for (const app of promotedApps) {
        await createNotificationInternal(
          app.user_id,
          'success',
          'Your Project Advanced to Stage 2: Prototype',
          `Congratulations! Your project "${app.project_title}" has advanced to Stage 2: Prototype. Lab access and mentorship support are now available.`,
          '/dashboard/innovator'
        );
      }

      // ── Step 4b: notify all coordinators ──────────────────────────────────
      const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
      const plural = promotedCount !== 1 ? 's' : '';
      await Promise.all(
        coordinators.rows.map(c =>
          createNotificationInternal(
            c.id,
            'info',
            'Application Window Closed',
            `Application window closed. ${promotedCount} project${plural} promoted to Stage 2.`,
            '/dashboard/coordinator'
          )
        )
      );

      logger.info(
        `[WindowAutomation] Window ${win.id} complete — ${promotedCount} startup(s) created, ` +
        `${coordinators.rows.length} coordinator(s) notified`
      );
    } catch (err) {
      await client.query('ROLLBACK');
      logger.error(`[WindowAutomation] Error processing window ${win.id}: ${err.message}`);
    } finally {
      client.release();
    }
  }
};

module.exports = { processWindowClosure };
