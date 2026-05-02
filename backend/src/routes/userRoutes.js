const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');

router.use(authMiddleware);

router.get('/me', userController.getMe);
router.put('/me', userController.updateMe);

// Example Coordinator only route
router.get('/admin-dashboard', roleGuard(['CRD']), (req, res) => {
  res.json({ message: 'Welcome to the Coordinator dashboard' });
});

module.exports = router;
