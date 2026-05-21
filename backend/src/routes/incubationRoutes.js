const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { BACKEND_ROOT } = require('../utils/uploadPaths');
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/incubationDocController');

// ── Public routes (no auth) ──────────────────────────────────────────────────
// Templates must be before router.use(authMiddleware) so a plain <a href> works
router.get('/template/proposal', ctrl.getProposalTemplate);
router.get('/template/award-letter', ctrl.getAwardLetterTemplate);

// All routes below this line require a valid JWT
router.use(authMiddleware);

const pdfFileFilter = (_req, file, cb) => {
  if (file.mimetype === 'application/pdf') cb(null, true);
  else cb(new Error('Only PDF files are accepted.'));
};

// Multer config: PDF only, max 20 MB, stored in uploads/proposals/
const proposalStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(BACKEND_ROOT, 'uploads/proposals');
    try {
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const proposalUpload = multer({
  storage: proposalStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: pdfFileFilter,
});

// Multer config: agreement letter PDFs stored in uploads/agreements/
const agreementStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(BACKEND_ROOT, 'uploads/agreements');
    try {
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const agreementUpload = multer({
  storage: agreementStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: pdfFileFilter,
});

// ── Mentor review queue ──────────────────────────────────────────────────────
router.get('/review-queue', roleGuard(['MTR']), ctrl.getMentorReviewQueue);
router.get('/reviewed-docs', roleGuard(['MTR']), ctrl.getMentorReviewedDocs);

// ── Mentor: agreement letters fully executed — ready for award letter ────────
router.get('/completed-agreements', roleGuard(['MTR']), ctrl.getMentorCompletedAgreements);

// ── Mentor: agreement letter generation flow ─────────────────────────────────
router.get('/mentor-agreement-startups', roleGuard(['MTR']), ctrl.getMentorAgreementStartups);
router.get('/documents/:startupId/agreement-letter/can-generate', roleGuard(['MTR']), ctrl.getMentorAgreementLetterStatus);
router.post('/documents/:startupId/agreement-letter/mentor-generate', roleGuard(['MTR']), ctrl.mentorGenerateAgreementLetter);

// ── VP/UIL: agreement letters pending their signature ────────────────────────
router.get('/agreement-letters/pending-signature', roleGuard(['VP', 'UIL']), ctrl.getPendingAgreementLetters);

// ── Startup documents (all 3 doc types) ─────────────────────────────────────
router.get('/documents/:startupId', ctrl.getDocuments);
router.put('/documents/:startupId/:docType', ctrl.saveDocument);
router.post('/documents/:startupId/:docType/submit', roleGuard(['STU']), ctrl.submitDocument);
router.patch('/documents/:startupId/:docType/sign', roleGuard(['STU', 'ADV', 'VP', 'UIL']), ctrl.signDocument);
router.patch('/documents/:id/review', roleGuard(['MTR']), ctrl.reviewDocument);

// ── Detailed Proposal PDF flow ───────────────────────────────────────────────
router.post(
  '/documents/:startupId/proposal/upload',
  roleGuard(['STU']),
  proposalUpload.single('proposal_pdf'),
  ctrl.uploadProposalPdf
);

router.get('/documents/:startupId/proposal/pdf', ctrl.getProposalPdf);

router.post('/documents/:startupId/proposal/submit-to-advisor', roleGuard(['STU']), ctrl.submitProposalToAdvisor);

router.patch('/documents/:startupId/proposal/comments', roleGuard(['ADV']), ctrl.saveAdvisorComments);

// ── Agreement Letter PDF flow ────────────────────────────────────────────────
router.post(
  '/documents/:startupId/agreement/upload-pdf',
  roleGuard(['STU']),
  agreementUpload.single('agreement_pdf'),
  ctrl.uploadAgreementPdf
);

router.get('/documents/:startupId/agreement/pdf', ctrl.getAgreementPdf);

// ── Award Letter ─────────────────────────────────────────────────────────────
router.get('/award-letters', ctrl.getAllAwardLetters);
router.get('/documents/:startupId/award-letter/prefill', roleGuard(['MTR']), ctrl.getAwardLetterPrefill);
router.post('/documents/:startupId/award-letter', roleGuard(['MTR']), ctrl.issueAwardLetter);
router.get('/documents/:startupId/award-letter', ctrl.getAwardLetter);
router.get('/documents/:startupId/award-letter/pdf', ctrl.getAwardLetterPdf);

module.exports = router;
