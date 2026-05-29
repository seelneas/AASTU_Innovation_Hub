const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/coordinatorController');
const investorCtrl = require('../controllers/investorController');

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
router.patch('/competitions/:id', ctrl.updateCompetition);
router.delete('/competitions/:id', ctrl.deleteCompetition);
router.patch('/competitions/:id/grant-limit', ctrl.setCompetitionGrantLimit);
router.patch('/competitions/:id/add-participant', ctrl.addParticipant);
router.patch('/competitions/:id/select-winners', ctrl.selectWinners);

// Advisors
router.get('/advisors', ctrl.getAdvisors);
router.post('/advisors/assign', ctrl.assignAdvisor);
router.post('/advisors/unassign', ctrl.unassignAdvisor);
router.get('/advisor-assignment-requests', ctrl.getAdvisorAssignmentRequests);
router.patch('/advisor-assignment-requests/:id/dismiss', ctrl.dismissAdvisorAssignmentRequest);

// Application Window
router.get('/application-window', ctrl.getApplicationWindow);
router.post('/application-window', ctrl.createApplicationWindow);
router.patch('/application-window/extend', ctrl.extendApplicationWindow);
router.patch('/application-window/close', ctrl.closeApplicationWindow);
router.patch('/application-window/form-config', ctrl.updateFormConfig);

// Mentor Assignments
router.get('/mentor-assignments', ctrl.getMentorAssignments);
router.patch('/mentor-assignments/:applicationId', ctrl.reassignMentor);

// Investor: toggle seeking_investment on incubating startups (stage 4+)
router.patch('/startups/:id/seeking-investment', investorCtrl.toggleSeekingInvestment);

module.exports = router;
