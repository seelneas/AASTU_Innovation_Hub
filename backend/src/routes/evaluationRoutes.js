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

// Assessments — mentor submits; coordinator + mentor + innovator can read
router.post('/rubrics/:id/assess', roleGuard(['MTR']), ctrl.submitAssessment);
router.get('/startups/:startupId/assessments', ctrl.getAssessments);
router.get('/startups/:startupId/progress', ctrl.getProgress);

// Evaluation periods — coordinator manages; all roles read
router.post('/periods', roleGuard(['CRD']), ctrl.createPeriod);
router.get('/periods', ctrl.listPeriods);
router.get('/periods/:periodId/compliance', roleGuard(['CRD']), ctrl.getComplianceDashboard);
router.get('/periods/:periodId/pending', roleGuard(['MTR']), ctrl.getPeriodPendingEvaluations);

// Innovator: milestone plan and progress report
router.post('/periods/:periodId/milestones', roleGuard(['STU']), ctrl.setMilestone);
router.post('/periods/:periodId/progress-report', roleGuard(['STU']), ctrl.submitProgressReport);
router.get('/periods/:periodId/my-status', roleGuard(['STU']), ctrl.getMyPeriodStatus);

// Innovator: detailed assessment feedback
router.get('/my-assessments', roleGuard(['STU']), ctrl.getMyAssessmentDetail);

module.exports = router;
