const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/investorController');
const { handleInvestorDocUpload } = require('../middleware/fileUpload');

// ── Public: no auth required ──────────────────────────────────────────────────
// IMPORTANT: must be before router.use(authMiddleware)
router.post('/apply', handleInvestorDocUpload, ctrl.submitApplication);

// All routes below require authentication
router.use(authMiddleware);

// ── INV: company profile ──────────────────────────────────────────────────────
router.get('/me/company', roleGuard(['INV']), ctrl.getMyCompany);
router.put('/me/company', roleGuard(['INV']), ctrl.updateMyCompany);

// ── INV: browse startups seeking investment ───────────────────────────────────
router.get('/startups', roleGuard(['INV']), ctrl.browseStartups);

// ── INV: investment interests / portfolio ─────────────────────────────────────
router.post('/interests', roleGuard(['INV']), ctrl.expressInterest);
router.get('/interests', roleGuard(['INV']), ctrl.getMyInterests);
router.get('/interests/:id', roleGuard(['INV']), ctrl.getInterestDetail);

module.exports = router;
