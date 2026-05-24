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

// Window status (all authenticated users)
router.get('/window-status', applicationController.getWindowStatus);

// Innovator routes
router.post('/', handleUploadErrors, applicationController.submitApplication);
router.get('/my', applicationController.getMyApplications);

// Mentor stats dashboard
router.get('/mentor-stats', roleGuard(['MTR']), applicationController.getMentorDashboardStats);

// Get single application (any authenticated user, controller handles authorization)
router.get('/:id', applicationController.getApplication);

// Download application attachments
router.get('/:id/download/:fileType', applicationController.downloadApplicationFile);

// Draft update/delete
router.put('/:id/draft', handleUploadErrors, applicationController.updateDraft);
router.delete('/:id/draft', applicationController.deleteDraft);

// Staff routes (Coordinator + Advisor + UIL + VP + President)
// Note: Mentors evaluate via POST /evaluation/applications/:id/evaluate — not via status patch
router.get('/', roleGuard(['MTR', 'CRD', 'ADV', 'UIL', 'VP', 'PRES']), applicationController.getAllApplications);
router.patch('/:id/status', roleGuard(['CRD', 'ADV', 'UIL', 'VP', 'PRES']), applicationController.updateApplicationStatus);

module.exports = router;
