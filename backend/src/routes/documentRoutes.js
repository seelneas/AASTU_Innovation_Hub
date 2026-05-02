const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const documentController = require('../controllers/documentController');

// All routes require authentication
router.use(authMiddleware);

// Upload a document
router.post('/', documentController.uploadDocument);

// Get all documents for current user
router.get('/', documentController.getMyDocuments);

// Delete a document
router.delete('/:id', documentController.deleteDocument);

module.exports = router;
