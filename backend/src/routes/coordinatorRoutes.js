const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/coordinatorController');

router.use(authMiddleware);
router.use(roleGuard(['CRD']));

// Dashboard
router.get('/dashboard-stats', ctrl.getDashboardStats);

// Pipeline
router.get('/pipeline', ctrl.getPipeline);
router.post('/startups', ctrl.createStartup);
router.patch('/startups/:id/advance', ctrl.advanceStage);
router.patch('/startups/:id/graduate', ctrl.graduateStartup);

// Competitions
router.get('/competitions', ctrl.getCompetitions);
router.post('/competitions', ctrl.createCompetition);
router.patch('/competitions/:id/add-participant', ctrl.addParticipant);
router.patch('/competitions/:id/select-winners', ctrl.selectWinners);

// Proposals & Budget
router.get('/proposals', ctrl.getProposals);
router.post('/budget-requests', ctrl.createBudgetRequest);
router.patch('/budget-requests/:id/forward', ctrl.forwardBudgetRequest);

// Advisors
router.get('/advisors', ctrl.getAdvisors);
router.post('/advisors/assign', ctrl.assignAdvisor);
router.post('/advisors/unassign', ctrl.unassignAdvisor);

// Profit Reports
router.get('/profit-reports', ctrl.getProfitReports);

// Application Window
router.get('/application-window', ctrl.getApplicationWindow);
router.post('/application-window', ctrl.createApplicationWindow);
router.patch('/application-window/close', ctrl.closeApplicationWindow);

// Mentor Assignments
router.get('/mentor-assignments', ctrl.getMentorAssignments);
router.patch('/mentor-assignments/:applicationId', ctrl.reassignMentor);

module.exports = router;
