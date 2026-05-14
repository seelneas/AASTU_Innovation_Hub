const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/uilController');

router.use(authMiddleware);

// Industry partners
router.get('/partners', roleGuard(['UIL', 'CRD', 'VP', 'PRES']), ctrl.getPartners);
router.post('/partners', roleGuard(['UIL']), ctrl.addPartner);

// Introductions
router.get('/introductions', roleGuard(['UIL', 'CRD', 'VP']), ctrl.getIntroductions);
router.post('/introductions', roleGuard(['UIL']), ctrl.addIntroduction);
router.patch('/introductions/:id/status', roleGuard(['UIL']), ctrl.updateIntroductionStatus);

// Incubating startups for intro modal
router.get('/incubating-startups', roleGuard(['UIL', 'CRD']), ctrl.getIncubatingStartups);

module.exports = router;
