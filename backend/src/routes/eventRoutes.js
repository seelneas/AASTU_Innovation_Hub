const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ctrl = require('../controllers/eventController');

router.use(authMiddleware);

router.get('/', ctrl.listEvents);
router.post('/', roleGuard(['CRD', 'MTR']), ctrl.createEvent);
router.get('/:id/attendance-roster', roleGuard(['CRD', 'MTR']), ctrl.getAttendanceRoster);
router.patch('/:id/attendance', roleGuard(['CRD', 'MTR']), ctrl.updateAttendance);
router.post('/:id/acknowledge', ctrl.acknowledgeEvent);
router.get('/:id', ctrl.getEvent);
router.post('/:id/register', ctrl.registerForEvent);
router.delete('/:id/register', ctrl.cancelRegistration);
router.patch('/:id/demo-results', roleGuard(['CRD']), ctrl.submitDemoResults);
router.get('/:id/demo-results', ctrl.getDemoResults);

module.exports = router;
