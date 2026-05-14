'use strict';

const cron = require('node-cron');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

const BACKEND_ROOT = path.join(__dirname, '../../');
const STALE_DAYS = 90;

/**
 * Delete a file from disk without throwing — log warnings on failure.
 * relativePath is stored in the DB as e.g. "uploads/gantt/file.pdf".
 */
const deleteFileSafe = (relativePath) => {
  if (!relativePath) return;
  try {
    const abs = path.join(BACKEND_ROOT, relativePath);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch (err) {
    logger.warn(`[DraftCleanup] Could not delete file "${relativePath}": ${err.message}`);
  }
};

/**
 * Find all draft applications untouched for STALE_DAYS and remove them.
 *
 * For each stale draft:
 *   1. Collect document file paths from the `documents` table
 *      (foreign key is ON DELETE SET NULL — paths are lost after delete)
 *   2. DELETE document records
 *   3. DELETE the application
 *      (mentor_assignments are ON DELETE CASCADE — cleaned automatically)
 *   4. Delete all collected disk files (gantt_chart_path, budget_table_path,
 *      and any uploaded documents)
 *   5. Notify the user
 *
 * Each application is wrapped in its own try/catch so one failure does not
 * prevent the rest from being processed.
 */
const processStaleDraftCleanup = async () => {
  const staleResult = await db.query(
    `SELECT id, user_id, project_title, gantt_chart_path, budget_table_path
     FROM innovation_applications
     WHERE status = 'draft'
       AND updated_at < NOW() - $1::INTERVAL`,
    [`${STALE_DAYS} days`]
  );

  if (staleResult.rows.length === 0) {
    logger.info('[DraftCleanup] No stale drafts found');
    return;
  }

  logger.info(`[DraftCleanup] ${staleResult.rows.length} stale draft(s) to remove`);

  for (const app of staleResult.rows) {
    try {
      // Collect document file paths before ON DELETE SET NULL erases the FK
      const docFiles = await db.query(
        `SELECT file_path FROM documents WHERE application_id = $1`,
        [app.id]
      );

      // Remove document records first
      await db.query(`DELETE FROM documents WHERE application_id = $1`, [app.id]);

      // Delete the application (CASCADE removes mentor_assignments)
      await db.query(`DELETE FROM innovation_applications WHERE id = $1`, [app.id]);

      // Delete files from disk — non-fatal
      deleteFileSafe(app.gantt_chart_path);
      deleteFileSafe(app.budget_table_path);
      for (const doc of docFiles.rows) deleteFileSafe(doc.file_path);

      await createNotificationInternal(
        app.user_id, 'info',
        'Old Draft Application Removed',
        `Your draft application "${app.project_title || 'Untitled'}" has been automatically removed after ${STALE_DAYS} days of inactivity. You can start a fresh application when the window is open.`,
        '/dashboard/innovator'
      );

      logger.info(
        `[DraftCleanup] Removed draft ${app.id} ("${app.project_title}") — ` +
        `${docFiles.rows.length} document file(s) deleted`
      );
    } catch (err) {
      logger.error(`[DraftCleanup] Failed to clean up draft ${app.id}: ${err.message}`);
    }
  }
};

/**
 * Register the weekly draft cleanup cron job.
 * Fires Sunday at 02:00 — low-traffic window, no user activity expected.
 * Call once from server.js after the server starts listening.
 */
const startDraftCleanupJob = () => {
  cron.schedule('0 2 * * 0', async () => {
    logger.info('[DraftCleanup] Weekly cleanup triggered');
    try {
      await processStaleDraftCleanup();
    } catch (err) {
      logger.error(`[DraftCleanup] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[DraftCleanup] Cron job registered — runs weekly on Sunday at 02:00');
};

module.exports = { startDraftCleanupJob, processStaleDraftCleanup };
