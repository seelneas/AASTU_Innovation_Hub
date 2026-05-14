const app = require('./app');
const http = require('http');
const { startWindowAutomationJob } = require('./jobs/windowAutomationJob');
const { startEvaluationAutoCloseJob } = require('./jobs/evaluationAutoClose');
const { startCompetitionStatusJob } = require('./jobs/competitionStatusJob');
const { startEvaluationReminderJob } = require('./jobs/evaluationReminderJob');
const { startQuarterlySnapshotJob } = require('./jobs/quarterlySnapshotJob');
const { startInnovatorDeadlineJob } = require('./jobs/innovatorDeadlineJob');
const { startDraftCleanupJob } = require('./jobs/draftCleanupJob');

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  startWindowAutomationJob();
  startEvaluationAutoCloseJob();
  startCompetitionStatusJob();
  startEvaluationReminderJob();
  startQuarterlySnapshotJob();
  startInnovatorDeadlineJob();
  startDraftCleanupJob();
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
  console.error(`Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});
