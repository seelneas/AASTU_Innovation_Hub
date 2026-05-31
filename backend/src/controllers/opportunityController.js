const axios = require('axios');
const db = require('../config/db');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * GET /api/v1/opportunities/scrape
 * Calls the AI service to scrape live opportunities from trusted sites.
 * CRD + MTR only.
 */
exports.scrapeOpportunities = async (req, res) => {
  try {
    const keywords = req.query.keywords
      ? req.query.keywords.split(',').map(k => k.trim()).filter(Boolean)
      : [];

    const response = await axios.post(
      `${AI_SERVICE_URL}/opportunities/scrape`,
      { keywords },
      { timeout: 35000 }
    );

    res.json({ success: true, data: response.data });
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ECONNABORTED') {
      return res.status(503).json({ success: false, error: { code: 'AI_UNAVAILABLE', message: 'AI service is unavailable.' } });
    }
    console.error('Opportunity scrape error:', err.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to scrape opportunities.' } });
  }
};

/**
 * GET /api/v1/opportunities
 * Lists all published opportunities. Visible to all authenticated users.
 */
exports.listOpportunities = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT o.*, u.full_name AS posted_by_name
       FROM opportunities o
       LEFT JOIN users u ON u.id = o.posted_by
       ORDER BY o.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List opportunities error:', err.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to load opportunities.' } });
  }
};

/**
 * POST /api/v1/opportunities/publish
 * Publishes a scraped opportunity to the opportunities board.
 * CRD + MTR only.
 */
exports.publishOpportunity = async (req, res) => {
  const { title, description, type, deadline, url, source } = req.body;
  const postedBy = req.user.id;

  if (!title) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'title is required.' } });
  }

  const safeType = ['hackathon', 'grant', 'competition', 'conference', 'other'].includes(type) ? type : 'other';

  try {
    const result = await db.query(
      `INSERT INTO opportunities (title, description, type, deadline, url, source, posted_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [title, description || null, safeType, deadline || null, url || null, source || null, postedBy]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Publish opportunity error:', err.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to publish opportunity.' } });
  }
};

/**
 * DELETE /api/v1/opportunities/:id
 * Removes a published opportunity. CRD + MTR only.
 */
exports.deleteOpportunity = async (req, res) => {
  try {
    const result = await db.query(
      'DELETE FROM opportunities WHERE id = $1 RETURNING id',
      [req.params.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Opportunity not found.' } });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('Delete opportunity error:', err.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete opportunity.' } });
  }
};
