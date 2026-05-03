const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const evaluationController = require('../controllers/evaluationController');

router.use(authMiddleware);

// Only Mentors and Coordinators can run AI assessment and submit evaluations
router.post('/:applicationId/ai-assess', roleGuard(['MTR', 'CRD']), evaluationController.runAIAssessment);
router.post('/:applicationId', roleGuard(['MTR', 'CRD']), evaluationController.submitEvaluation);

module.exports = router;
