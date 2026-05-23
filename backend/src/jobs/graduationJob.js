'use strict';

const cron = require('node-cron');
const db = require('../config/db');
const logger = require('../utils/logger');
const { createNotificationInternal } = require('../controllers/notificationController');

/**
 * Auto-graduate all stage-4 startups whose incubation_end_date has passed.
 * Called by the daily cron and exposed for manual/test invocations.
 */
const runGraduationCheck = async () => {
  // Find every incubating startup whose incubation period has expired
  const due = await db.query(`
    SELECT s.id, s.name, s.user_id, s.source_competition_id, c.name AS competition_name
    FROM   startups s
    LEFT JOIN competitions c ON c.id = s.source_competition_id
    WHERE  s.pipeline_stage = 4
      AND  s.incubation_end_date IS NOT NULL
      AND  s.incubation_end_date <= NOW()
  `);

  if (due.rows.length === 0) {
    logger.info('[GraduationJob] No startups due for graduation.');
    return;
  }

  logger.info(`[GraduationJob] Graduating ${due.rows.length} startup(s).`);

  const coordinators = await db.query(
    `SELECT id FROM users WHERE role = 'coordinator' AND is_active = TRUE`
  );

  for (const startup of due.rows) {
    await db.query(
      `UPDATE startups
       SET pipeline_stage    = 5,
           pipeline_status   = 'graduated',
           graduated_at      = NOW(),
           updated_at        = NOW()
       WHERE id = $1`,
      [startup.id]
    );

    const compNote = startup.competition_name
      ? ` You entered incubation through "${startup.competition_name}".`
      : '';

    await createNotificationInternal(
      startup.user_id, 'success',
      'Congratulations — You Have Graduated!',
      `Your startup "${startup.name}" has successfully completed the AASTU incubation program and graduated.${compNote} Your journey with AASTU Innovation Hub has been outstanding. Best wishes for your future endeavors!`,
      '/dashboard/innovator?tab=incubation'
    );

    for (const coord of coordinators.rows) {
      await createNotificationInternal(
        coord.id, 'info',
        `Startup Graduated: ${startup.name}`,
        `"${startup.name}" has automatically graduated after completing its incubation period.${compNote} Their records are preserved in the system.`,
        '/dashboard/coordinator?tab=pipeline'
      );
    }

    logger.info(`[GraduationJob] Graduated startup "${startup.name}" (${startup.id}).`);
  }
};

/**
 * Register the daily graduation cron job.
 * Fires every day at 01:00 AM.
 * Call once from server.js after the server starts listening.
 */
const startGraduationJob = () => {
  cron.schedule('0 1 * * *', async () => {
    logger.info('[GraduationJob] Daily graduation check triggered.');
    try {
      await runGraduationCheck();
    } catch (err) {
      logger.error(`[GraduationJob] Unhandled error: ${err.message}`);
    }
  });

  logger.info('[GraduationJob] Cron job registered — runs daily at 01:00 AM.');
};

module.exports = { startGraduationJob, runGraduationCheck };
