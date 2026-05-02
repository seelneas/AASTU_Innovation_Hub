const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const notificationController = require('../controllers/notificationController');

// All routes require authentication
router.use(authMiddleware);

// Get notifications for current user
router.get('/', notificationController.getNotifications);

// Mark all as read (must be before /:id routes)
router.patch('/read-all', notificationController.markAllAsRead);

// Mark single notification as read
router.patch('/:id/read', notificationController.markAsRead);

// Create notification (admin/internal use)
router.post('/', notificationController.createNotification);

module.exports = router;
