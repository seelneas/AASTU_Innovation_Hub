const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const financeController = require('../controllers/financeController');

router.use(authMiddleware);

router.get('/budgets', financeController.getBudgetRequests);

// Students submit
router.post('/budgets', roleGuard(['STU']), financeController.submitBudgetRequest);

// Coordinator routes
router.post('/budgets/:id/route', roleGuard(['CRD']), financeController.routeBudgetRequest);

// UIL and VP evaluate
router.post('/budgets/:id/evaluate', roleGuard(['UIL', 'VP']), financeController.evaluateBudgetRequest);

module.exports = router;
