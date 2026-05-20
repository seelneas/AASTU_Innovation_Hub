const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');

router.use(authMiddleware);
router.use(roleGuard(['CRD']));

// User listing and management — coordinator only
router.get('/users', userController.getAllUsers);
router.post('/users', userController.createUser);
router.put('/users/:id', userController.updateUser);

// Role assignment — triggers token revocation + audit log
router.patch('/users/:id/role', userController.changeUserRole);

// Audit trail
router.get('/audit-logs', userController.getAuditLogs);

module.exports = router;
