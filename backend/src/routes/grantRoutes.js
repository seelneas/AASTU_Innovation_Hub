const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/grantController');
const { handleEvidenceUpload } = require('../middleware/fileUpload');

router.use(authMiddleware);

// Coordinator: all grants + forward
router.get('/all', roleGuard(['CRD']), ctrl.getAllGrants);
router.patch('/:id/forward', roleGuard(['CRD']), ctrl.forwardGrant);

// UIL + VP: pending for approval
router.get('/startup-profile/:startupId', roleGuard(['UIL', 'VP']), ctrl.getStartupProfile);
router.get('/pending', roleGuard(['UIL', 'VP']), ctrl.getPendingForApprover);
router.patch('/:id/approve', roleGuard(['UIL', 'VP']), ctrl.approveGrant);

// Mentor: evidence verification queue
router.get('/evidence-queue', roleGuard(['MTR']), ctrl.getMentorEvidenceQueue);
router.get('/evidence-completed', roleGuard(['MTR']), ctrl.getMentorCompletedEvidence);
router.patch('/evidence/:evidenceId/verify', roleGuard(['MTR']), ctrl.verifyEvidence);

// Startup grant requests
router.get('/:startupId', ctrl.getGrants);
router.post('/:startupId/request', roleGuard(['STU']), ctrl.createGrantRequest);

// Evidence
router.get('/evidence/:evidenceId/file/:fileIndex', ctrl.downloadEvidenceFile);
router.post('/:requestId/evidence', roleGuard(['STU']), handleEvidenceUpload, ctrl.submitEvidence);
router.get('/:requestId/evidence', ctrl.getEvidence);

module.exports = router;
