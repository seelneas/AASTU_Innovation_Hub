const db = require('../config/db');

// GET /api/v1/resources/listings  — all available listings (any authenticated user)
exports.listResourceListings = async (req, res) => {
  try {
    const { available_only } = req.query;
    const where = available_only === 'false' ? '' : 'WHERE rl.is_available = TRUE';
    const result = await db.query(
      `SELECT rl.*, u.full_name AS mentor_name
       FROM mentor_resource_listings rl
       JOIN users u ON u.id = rl.mentor_id
       ${where}
       ORDER BY rl.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('listResourceListings error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch listings.' } });
  }
};

// GET /api/v1/resources/listings/mine  — mentor's own listings
exports.getMyListings = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT * FROM mentor_resource_listings WHERE mentor_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getMyListings error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch listings.' } });
  }
};

// POST /api/v1/resources/listings  — mentor creates a listing
exports.createListing = async (req, res) => {
  try {
    const { title, resource_type, description, quantity, location } = req.body;
    if (!title || !resource_type) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'title and resource_type are required.' } });
    }
    const valid = ['lab_access', 'materials', 'equipment', 'other'];
    if (!valid.includes(resource_type)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: `resource_type must be one of: ${valid.join(', ')}` } });
    }
    const result = await db.query(
      `INSERT INTO mentor_resource_listings (mentor_id, title, resource_type, description, quantity, location)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [req.user.id, title, resource_type, description || null, quantity || null, location || null]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('createListing error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create listing.' } });
  }
};

// PUT /api/v1/resources/listings/:id  — mentor updates their own listing
exports.updateListing = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, resource_type, description, quantity, location, is_available } = req.body;
    const result = await db.query(
      `UPDATE mentor_resource_listings SET
         title         = COALESCE($3, title),
         resource_type = COALESCE($4, resource_type),
         description   = COALESCE($5, description),
         quantity      = COALESCE($6, quantity),
         location      = COALESCE($7, location),
         is_available  = COALESCE($8, is_available),
         updated_at    = NOW()
       WHERE id = $1 AND mentor_id = $2
       RETURNING *`,
      [id, req.user.id, title, resource_type, description, quantity, location, is_available]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Listing not found or not yours.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('updateListing error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update listing.' } });
  }
};

// DELETE /api/v1/resources/listings/:id  — mentor deletes their own listing
exports.deleteListing = async (req, res) => {
  try {
    const result = await db.query(
      `DELETE FROM mentor_resource_listings WHERE id = $1 AND mentor_id = $2 RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Listing not found or not yours.' } });
    }
    res.json({ success: true, data: { id: result.rows[0].id } });
  } catch (err) {
    console.error('deleteListing error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete listing.' } });
  }
};
