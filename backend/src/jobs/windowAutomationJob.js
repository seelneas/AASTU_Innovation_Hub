'use strict';

const cron = require('node-cron');
const logger = require('../utils/logger');
const { processWindowClosure } = require('../services/windowAutomationService');

/**
 * Start the application-window automation cron job.
 * Fires every 5 minutes, checks for windows that should be closed,
 * promotes approved applications to Stage 2, and notifies stakeholders.
 */
const startWindowAutomationJob = () => {
  cron.schedule('*/5 * * * *', async () => {
    logger.info('[WindowAutomation] Scheduled check triggered');
    try {
      await processWindowClosure();
    } catch (err) {
      logger.error(`[WindowAutomation] Unhandled error in cron runner: ${err.message}`);
    }
  });

  logger.info('[WindowAutomation] Cron job registered — runs every 5 minutes');
};

module.exports = { startWindowAutomationJob };
