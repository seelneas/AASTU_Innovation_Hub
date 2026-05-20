const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/advisorController');

// Public: validate invite token + register via invite
router.get('/invite/validate/:token', ctrl.validateInviteToken);
router.post('/register', ctrl.registerViaInvite);

// All other routes require auth
router.use(authMiddleware);

// Coordinator: manage invites
router.post('/invite', roleGuard(['CRD']), ctrl.generateInvite);
router.get('/invites', roleGuard(['CRD']), ctrl.listInvites);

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

// Innovator: view and respond to advisor-initiated requests
router.get('/connections/offers', roleGuard(['STU']), ctrl.getAdvisorOffers);
router.patch('/connections/:id/respond', roleGuard(['STU']), ctrl.respondToAdvisorOffer);

module.exports = router;
