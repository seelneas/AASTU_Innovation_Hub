const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/presidentController');

router.use(authMiddleware);
router.use(roleGuard(['PRES']));

router.get('/overview-stats',        ctrl.getOverviewStats);
router.get('/quarterly-performance', ctrl.getQuarterlyPerformance);
router.get('/success-stories',       ctrl.getSuccessStories);
router.get('/graduation-cohorts',    ctrl.getGraduationCohorts);
router.get('/testimonials',          ctrl.getTestimonials);

module.exports = router;
