const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/evaluationController');

router.use(authMiddleware);

// Rubrics — coordinator creates/edits; mentor + innovator can read
router.get('/rubrics', ctrl.listRubrics);
router.post('/rubrics', roleGuard(['CRD']), ctrl.createRubric);
router.get('/rubrics/:id', ctrl.getRubric);
router.patch('/rubrics/:id', roleGuard(['CRD']), ctrl.updateRubric);

// My startups — must be before /:startupId routes to avoid route conflict
router.get('/my-startups', roleGuard(['MTR']), ctrl.getMyStartups);
router.get('/mentor-action-summary', roleGuard(['MTR']), ctrl.getMentorActionSummary);

// Assessments — mentor submits; coordinator + mentor + innovator can read
router.post('/rubrics/:id/assess', roleGuard(['MTR']), ctrl.submitAssessment);
router.get('/startups/:startupId/assessments', ctrl.getAssessments);
router.get('/startups/:startupId/progress', ctrl.getProgress);

// Evaluation cycles — coordinator creates; all roles read
router.post('/cycles', roleGuard(['CRD']), ctrl.createCycle);
router.get('/cycles', ctrl.listCycles);
router.get('/cycles/:cycleId/eligibility', ctrl.getCycleEligibility);

// Evaluation periods — coordinator manages; all roles read
router.post('/periods', roleGuard(['CRD']), ctrl.createPeriod);
router.patch('/periods/:periodId', roleGuard(['CRD']), ctrl.updatePeriod);
router.get('/periods', ctrl.listPeriods);
router.get('/periods/:periodId/compliance', roleGuard(['CRD']), ctrl.getComplianceDashboard);
router.get('/periods/:periodId/pending', roleGuard(['MTR']), ctrl.getPeriodPendingEvaluations);

// Innovator: milestone plan and progress report
router.post('/periods/:periodId/milestones', roleGuard(['STU']), ctrl.setMilestone);
router.post('/periods/:periodId/progress-report', roleGuard(['STU']), ctrl.submitProgressReport);
router.get('/periods/:periodId/my-status', roleGuard(['STU']), ctrl.getMyPeriodStatus);

// Innovator: detailed assessment feedback
router.get('/my-assessments', roleGuard(['STU']), ctrl.getMyAssessmentDetail);

// Innovator: all submitted progress reports (used to derive early-access unlocking)
router.get('/my-progress-reports', roleGuard(['STU']), ctrl.getMyProgressReports);

// ─── Application-stage evaluation (pre-approval) ──────────────────────────────
// Fixed criteria definition (public to authenticated users)
router.get('/criteria', ctrl.getApplicationEvaluationCriteria);

// Mentor: see applications assigned to them for evaluation
router.get('/my-assigned-applications', roleGuard(['MTR']), ctrl.getMyAssignedApplications);

// Mentor: submit evaluation for a specific application
router.post('/applications/:applicationId/evaluate', roleGuard(['MTR']), ctrl.submitApplicationEvaluation);

// Mentor + Coordinator+: read evaluations for an application
router.get('/applications/:applicationId/evaluations', roleGuard(['MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES']), ctrl.getApplicationEvaluations);

// Coordinator: all applications with evaluator scores and pass/fail status
router.get('/coordinator/application-scores', roleGuard(['CRD', 'ADV', 'UIL', 'VP', 'PRES']), ctrl.getApplicationScoreOverview);

// Coordinator: assign one evaluating mentor as journey mentor for an approved startup
router.post('/applications/:applicationId/assign-journey-mentor', roleGuard(['CRD']), ctrl.assignJourneyMentor);

module.exports = router;
