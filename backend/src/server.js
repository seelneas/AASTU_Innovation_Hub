require('dotenv').config();
const app = require('./app');
const http = require('http');
const { initSocket } = require('./socket/socketServer');
const { verifySmtpConnection } = require('./services/emailService');
const { initEmailTransport } = require('./services/emailService');
const { startWindowAutomationJob } = require('./jobs/windowAutomationJob');
const { startEvaluationAutoCloseJob } = require('./jobs/evaluationAutoClose');
const { startCompetitionStatusJob } = require('./jobs/competitionStatusJob');
const { startEvaluationReminderJob } = require('./jobs/evaluationReminderJob');
const { startQuarterlySnapshotJob } = require('./jobs/quarterlySnapshotJob');
const { startInnovatorDeadlineJob } = require('./jobs/innovatorDeadlineJob');
const { startDraftCleanupJob } = require('./jobs/draftCleanupJob');
const { startGraduationJob } = require('./jobs/graduationJob');
const { startEventReminderJob } = require('./jobs/eventReminderJob');

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);
initSocket(server);

server.listen(PORT, async () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  await verifySmtpConnection();
  if (process.env.GOOGLE_CLIENT_ID && process.env.NODE_ENV !== 'production') {
    console.log(
      `Google OAuth callback (register this exact URI in Google Cloud Console): ${process.env.GOOGLE_CALLBACK_URL || `http://localhost:${PORT}/api/v1/auth/google/callback`}`
    );
  }
  startWindowAutomationJob();
  startEvaluationAutoCloseJob();
  startCompetitionStatusJob();
  startEvaluationReminderJob();
  startQuarterlySnapshotJob();
  startInnovatorDeadlineJob();
  startDraftCleanupJob();
  startGraduationJob();
  startEventReminderJob();
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.error(`Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});
