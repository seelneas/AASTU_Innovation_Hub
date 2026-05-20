const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/uilController');
const investorCtrl = require('../controllers/investorController');

router.use(authMiddleware);

// Dashboard stats
router.get('/dashboard-stats', roleGuard(['UIL']), ctrl.getDashboardStats);

// Industry partners
router.get('/partners', roleGuard(['UIL', 'CRD', 'VP', 'PRES']), ctrl.getPartners);
router.post('/partners', roleGuard(['UIL']), ctrl.addPartner);
router.patch('/partners/:id/status', roleGuard(['UIL']), ctrl.updatePartnerStatus);
router.delete('/partners/:id', roleGuard(['UIL']), ctrl.deletePartner);

// Introductions
router.get('/introductions', roleGuard(['UIL', 'CRD', 'VP']), ctrl.getIntroductions);
router.post('/introductions', roleGuard(['UIL']), ctrl.addIntroduction);
router.patch('/introductions/:id/status', roleGuard(['UIL']), ctrl.updateIntroductionStatus);
router.delete('/introductions/:id', roleGuard(['UIL']), ctrl.deleteIntroduction);

// Incubating startups for intro modal
router.get('/incubating-startups', roleGuard(['UIL', 'CRD']), ctrl.getIncubatingStartups);

// Investor applications
router.get('/investor-applications', roleGuard(['UIL']), investorCtrl.listApplications);
router.get('/investor-applications/:id', roleGuard(['UIL']), investorCtrl.getApplicationDetail);
router.patch('/investor-applications/:id/review', roleGuard(['UIL']), investorCtrl.reviewApplication);

// Investment interests
router.get('/investor-interests', roleGuard(['UIL']), investorCtrl.listAllInterests);
router.patch('/investor-interests/:id', roleGuard(['UIL']), investorCtrl.updateInterestStatus);

module.exports = router;
