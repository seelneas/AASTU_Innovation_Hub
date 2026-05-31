const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/opportunityController');

router.use(authMiddleware);

router.get('/',          ctrl.listOpportunities);                          // all roles
router.get('/scrape',    roleGuard(['CRD', 'MTR']), ctrl.scrapeOpportunities);
router.post('/publish',  roleGuard(['CRD', 'MTR']), ctrl.publishOpportunity);
router.delete('/:id',    roleGuard(['CRD', 'MTR']), ctrl.deleteOpportunity);

module.exports = router;
