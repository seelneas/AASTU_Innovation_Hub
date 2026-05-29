const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/advisorController');
const { handleResourceUpload, handleBdReviewUpload } = require('../middleware/fileUpload');

// All routes require auth
router.use(authMiddleware);

// Advisor: profile management
router.get('/profile', roleGuard(['ADV']), ctrl.getMyProfile);
router.put('/profile', roleGuard(['ADV']), ctrl.updateMyProfile);

// Public (authenticated): browse available advisors
router.get('/available', ctrl.listAvailable);

// Connections (innovator-initiated)
router.post('/connections/request', roleGuard(['STU']), ctrl.requestConnection);
router.get('/connections/incoming', roleGuard(['ADV']), ctrl.getIncomingConnections);
router.patch('/connections/:id', roleGuard(['ADV']), ctrl.respondConnection);
router.get('/connections/mine', roleGuard(['STU']), ctrl.getMyConnections);
router.get('/my-startups', roleGuard(['ADV']), ctrl.getMyStartups);

// Advisor-initiated: browse projects & self-request
router.get('/projects', roleGuard(['ADV']), ctrl.browseIncubationProjects);
router.post('/connections/offer', roleGuard(['ADV']), ctrl.requestToAdvise);

// Meetings (advisor)
router.post('/meetings', roleGuard(['ADV']), ctrl.scheduleMeeting);
router.get('/meetings', roleGuard(['ADV']), ctrl.getMeetings);
router.patch('/meetings/:id/cancel', roleGuard(['ADV']), ctrl.cancelMeeting);

// Meetings (innovator view)
router.get('/meetings/my-startup', roleGuard(['STU']), ctrl.getStartupMeetings);

// Innovator: view and respond to advisor-initiated requests
router.get('/connections/offers', roleGuard(['STU']), ctrl.getAdvisorOffers);
router.patch('/connections/:id/respond', roleGuard(['STU']), ctrl.respondToAdvisorOffer);

// ── Resource Library ─────────────────────────────────────────────────────────
router.post('/resources', roleGuard(['ADV']), handleResourceUpload, ctrl.uploadResource);
router.post('/resources/link', roleGuard(['ADV']), ctrl.addVideoLink);
router.get('/resources', roleGuard(['ADV']), ctrl.getMyResources);
router.get('/resources/startup', roleGuard(['STU']), ctrl.getStartupResources);
router.delete('/resources/:id', roleGuard(['ADV']), ctrl.deleteResource);

// Innovator: escalate advisor help to coordinator
router.post('/assignment-request', roleGuard(['STU']), ctrl.requestCoordinatorHelp);
router.get('/assignment-request/mine', roleGuard(['STU']), ctrl.getMyAssignmentRequest);

// ── BD Document Reviews ──────────────────────────────────────────────────────
// Advisor
router.get('/bd-reviews', roleGuard(['ADV']), ctrl.getReviewSubmissions);
router.post('/bd-reviews/:id/comment', roleGuard(['ADV']), handleBdReviewUpload, ctrl.commentOnReview);
// Innovator
router.post('/bd-reviews', roleGuard(['STU']), handleBdReviewUpload, ctrl.submitDocumentReview);
router.get('/bd-reviews/mine', roleGuard(['STU']), ctrl.getMyReviewSubmissions);
router.post('/bd-reviews/:id/reply', roleGuard(['STU']), handleBdReviewUpload, ctrl.replyToReview);

module.exports = router;
