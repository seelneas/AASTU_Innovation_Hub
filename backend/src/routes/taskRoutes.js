const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/taskController');

// All task routes require authentication
router.use(authMiddleware);

// Restrict access to Innovators (STU) and Advisors (ADV)
router.use(roleGuard(['STU', 'ADV']));

router.get('/', ctrl.getTasks);
router.post('/', ctrl.createTask);
router.put('/:id', ctrl.updateTask);
router.patch('/:id/complete', ctrl.toggleTaskComplete);
router.delete('/:id', ctrl.deleteTask);

module.exports = router;
