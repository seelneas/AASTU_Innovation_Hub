const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const chatController = require('../controllers/chatController');

router.use(authMiddleware);

router.get('/eligible-users', chatController.getEligibleUsers);
router.get('/unread-count', chatController.getUnreadCount);
router.get('/conversations', chatController.listConversations);
router.get('/conversations/:id/messages', chatController.getMessages);
router.post('/conversations', chatController.createOrFindConversation);
router.patch('/conversations/:id/read', chatController.markConversationRead);

module.exports = router;
