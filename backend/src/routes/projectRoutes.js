const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const projectController = require('../controllers/projectController');

router.use(authMiddleware);

router.get('/', projectController.getMyProjects);
router.get('/:id', projectController.getProjectById);
router.post('/:id/prototype-logs', projectController.submitPrototypeLog);
router.get('/:id/prototype-logs', projectController.getPrototypeLogs);

module.exports = router;
