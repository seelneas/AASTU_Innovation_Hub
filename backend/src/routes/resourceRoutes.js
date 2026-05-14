const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/resourceController');

router.use(authMiddleware);

router.get('/requests', ctrl.listRequests);
router.post('/requests', roleGuard(['STU']), ctrl.createRequest);
router.get('/requests/incoming', roleGuard(['MTR']), ctrl.getIncomingRequests);
router.patch('/requests/:id/resubmit', roleGuard(['STU']), ctrl.resubmitRequest);
router.patch('/requests/:id', roleGuard(['MTR']), ctrl.reviewRequest);

module.exports = router;
