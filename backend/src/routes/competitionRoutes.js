const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const competitionController = require('../controllers/competitionController');

router.use(authMiddleware);

router.get('/', competitionController.getCompetitions);

// Coordinators only
router.post('/', roleGuard(['CRD']), competitionController.createCompetition);
router.post('/:id/finalize', roleGuard(['CRD']), competitionController.finalizeCompetition);

// Judges (e.g. Advisors/Coordinators/UIL/VP/Mentors)
router.post('/:id/evaluate', roleGuard(['MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES']), competitionController.submitPitchScore);

module.exports = router;
