const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authMiddleware');
const roleGuard = require('../middleware/roleGuard');
const ai = require('../controllers/aiController');

router.use(authenticate);

// Mentor innovation audit (web search + Gemini)
router.get('/audit/:applicationId', roleGuard(['MTR']), ai.getSavedAudit);
router.post('/audit', roleGuard(['MTR']), ai.runAudit);

// Innovator program guide chat (reads user's own application data)
router.post('/guide/chat', roleGuard(['STU']), ai.guideChat);

module.exports = router;
