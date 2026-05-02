const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const { handleUploadErrors } = require('../middleware/fileUpload');
const applicationController = require('../controllers/applicationController');

// All routes require authentication
router.use(authMiddleware);

// Draft routes (must be before /:id)
router.post('/draft', handleUploadErrors, applicationController.saveDraft);
router.get('/draft', applicationController.getDraft);

// Dashboard stats
router.get('/dashboard-stats', applicationController.getDashboardStats);

// Innovator routes
router.post('/', handleUploadErrors, applicationController.submitApplication);
router.get('/my', applicationController.getMyApplications);

// Get single application (any authenticated user, controller handles authorization)
router.get('/:id', applicationController.getApplication);

// Draft update/delete
router.put('/:id/draft', handleUploadErrors, applicationController.updateDraft);
router.delete('/:id/draft', applicationController.deleteDraft);

// Admin-only routes (Coordinator, Advisor, UIL, VP, President)
router.get('/', roleGuard(['CRD', 'ADV', 'UIL', 'VP', 'PRES']), applicationController.getAllApplications);
router.patch('/:id/status', roleGuard(['CRD', 'ADV', 'UIL', 'VP', 'PRES']), applicationController.updateApplicationStatus);

module.exports = router;
