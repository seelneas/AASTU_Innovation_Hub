const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');

router.use(authMiddleware);

router.get('/me', userController.getMe);
router.put('/me', userController.updateMe);

// Competition self-service for innovators
router.get('/competitions', userController.getOpenCompetitions);
router.post('/competitions/:id/register', userController.registerForCompetition);
router.delete('/competitions/:id/register', userController.unregisterFromCompetition);

// User Management — coordinator only
router.get('/', roleGuard(['CRD']), userController.getAllUsers);
router.post('/', roleGuard(['CRD']), userController.createUser);
router.put('/:id', roleGuard(['CRD']), userController.updateUser);

// Example Coordinator only route
router.get('/admin-dashboard', roleGuard(['CRD']), (req, res) => {

  res.json({ message: 'Welcome to the Coordinator dashboard' });
});

module.exports = router;
