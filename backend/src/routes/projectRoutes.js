const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Public: list all projects that have reached the incubation stage
router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         s.id,
         s.name,
         s.founder_name,
         s.department,
         s.pipeline_status,
         s.budget_approved,
         s.budget_requested,
         ia.short_summary,
         ia.application_area
       FROM startups s
       LEFT JOIN innovation_applications ia ON ia.id = s.application_id
       WHERE s.pipeline_status IN ('incubating', 'business', 'graduated')
       ORDER BY s.updated_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List projects error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch projects.' } });
  }
});

// Public: get a single project by id
router.get('/:id', async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         s.id,
         s.name,
         s.founder_name,
         s.department,
         s.pipeline_status,
         s.budget_approved,
         s.budget_requested,
         ia.short_summary,
         ia.application_area,
         ia.general_objective,
         ia.expected_output,
         ia.methodology
       FROM startups s
       LEFT JOIN innovation_applications ia ON ia.id = s.application_id
       WHERE s.id = $1
         AND s.pipeline_status IN ('incubating', 'business', 'graduated')`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Project not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Get project error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch project.' } });
  }
});

module.exports = router;
