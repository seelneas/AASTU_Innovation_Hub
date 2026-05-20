const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/resourceController');
const listingCtrl = require('../controllers/resourceListingController');

router.use(authMiddleware);

// ── Resource requests ────────────────────────────────────────────────────────
router.get('/requests', ctrl.listRequests);
router.post('/requests', roleGuard(['STU']), ctrl.createRequest);
router.get('/requests/incoming', roleGuard(['MTR']), ctrl.getIncomingRequests);
router.patch('/requests/:id/resubmit', roleGuard(['STU']), ctrl.resubmitRequest);
router.patch('/requests/:id', roleGuard(['MTR']), ctrl.reviewRequest);

// ── Resource listings (mentor-posted available resources) ────────────────────
router.get('/listings', listingCtrl.listResourceListings);
router.get('/listings/mine', roleGuard(['MTR']), listingCtrl.getMyListings);
router.post('/listings', roleGuard(['MTR']), listingCtrl.createListing);
router.put('/listings/:id', roleGuard(['MTR']), listingCtrl.updateListing);
router.delete('/listings/:id', roleGuard(['MTR']), listingCtrl.deleteListing);

module.exports = router;
