const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/vpController');

router.use(authMiddleware);
router.use(roleGuard(['VP']));

router.get('/dashboard-stats',    ctrl.getDashboardStats);
router.get('/profit-reports',     ctrl.getProfitReports);
router.get('/incubation-cohorts', ctrl.getIncubationCohorts);

module.exports = router;
