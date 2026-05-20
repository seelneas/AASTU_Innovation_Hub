const db = require('../config/db');

// ─── Industry Partners ────────────────────────────────────────────────────────

exports.getPartners = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT id, name, sector, contact_phone AS contact, email, status, created_at
       FROM industry_partners
       ORDER BY status DESC, name ASC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getPartners error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch partners.' } });
  }
};

exports.addPartner = async (req, res) => {
  try {
    const { name, sector, contact_phone, email } = req.body;
    if (!name || !sector) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'name and sector are required.' } });
    }

    const result = await db.query(
      `INSERT INTO industry_partners (name, sector, contact_phone, email, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, sector, contact_phone AS contact, email, status, created_at`,
      [name.trim(), sector.trim(), contact_phone || null, email || null, req.user.id]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('addPartner error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to add partner.' } });
  }
};

// ─── Introductions ────────────────────────────────────────────────────────────

exports.getIntroductions = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT si.id, s.name AS startup_name, ip.name AS partner_name,
              ip.sector, si.status, si.notes,
              si.introduced_at::text AS date, si.startup_id, si.partner_id
       FROM startup_introductions si
       JOIN startups s ON s.id = si.startup_id
       JOIN industry_partners ip ON ip.id = si.partner_id
       ORDER BY si.introduced_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getIntroductions error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch introductions.' } });
  }
};

exports.addIntroduction = async (req, res) => {
  try {
    const { startup_id, partner_id, notes } = req.body;
    if (!startup_id || !partner_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id and partner_id are required.' } });
    }

    const result = await db.query(
      `INSERT INTO startup_introductions (startup_id, partner_id, notes, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, startup_id, partner_id, status, notes, introduced_at::text AS date`,
      [startup_id, partner_id, notes || null, req.user.id]
    );

    // Fetch with joined names for the response
    const row = await db.query(
      `SELECT si.id, s.name AS startup_name, ip.name AS partner_name,
              ip.sector, si.status, si.notes,
              si.introduced_at::text AS date, si.startup_id, si.partner_id
       FROM startup_introductions si
       JOIN startups s ON s.id = si.startup_id
       JOIN industry_partners ip ON ip.id = si.partner_id
       WHERE si.id = $1`,
      [result.rows[0].id]
    );

    res.status(201).json({ success: true, data: row.rows[0] });
  } catch (err) {
    console.error('addIntroduction error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create introduction.' } });
  }
};

exports.updateIntroductionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const valid = ['proposed', 'meeting_scheduled', 'deal_in_progress', 'partnership_formed'];
    if (!valid.includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid status value.' } });
    }

    const updateFields = ['status = $1', 'updated_at = NOW()'];
    const values = [status];
    if (notes !== undefined) {
      updateFields.push(`notes = $${values.length + 1}`);
      values.push(notes);
    }
    values.push(id);

    await db.query(
      `UPDATE startup_introductions SET ${updateFields.join(', ')} WHERE id = $${values.length}`,
      values
    );

    const row = await db.query(
      `SELECT si.id, s.name AS startup_name, ip.name AS partner_name,
              ip.sector, si.status, si.notes,
              si.introduced_at::text AS date, si.startup_id, si.partner_id
       FROM startup_introductions si
       JOIN startups s ON s.id = si.startup_id
       JOIN industry_partners ip ON ip.id = si.partner_id
       WHERE si.id = $1`,
      [id]
    );
    if (row.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Introduction not found.' } });
    }

    res.json({ success: true, data: row.rows[0] });
  } catch (err) {
    console.error('updateIntroductionStatus error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update introduction.' } });
  }
};

// ─── Incubating startups for intro modal dropdown ─────────────────────────────

exports.getIncubatingStartups = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT id, name, department
       FROM startups
       WHERE pipeline_status = 'incubating'
       ORDER BY name ASC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getIncubatingStartups error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch startups.' } });
  }
};

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

exports.getDashboardStats = async (_req, res) => {
  try {
    const [grantRes, partnerRes, introRes, startupRes] = await Promise.all([
      db.query(`
        SELECT COUNT(*) AS pending_uil
        FROM grant_requests
        WHERE status = 'pending_uil'
      `),
      db.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'active') AS active,
          COUNT(*)                                   AS total
        FROM industry_partners
      `),
      db.query(`
        SELECT
          COUNT(*)                                                      AS total,
          COUNT(*) FILTER (WHERE status = 'partnership_formed')        AS partnerships_formed,
          COUNT(*) FILTER (WHERE status = 'deal_in_progress')          AS deals_in_progress
        FROM startup_introductions
      `),
      db.query(`
        SELECT COUNT(*) AS incubating
        FROM startups
        WHERE pipeline_status = 'incubating'
      `),
    ]);

    res.json({
      success: true,
      data: {
        pending_grants:       parseInt(grantRes.rows[0].pending_uil)         || 0,
        active_partners:      parseInt(partnerRes.rows[0].active)            || 0,
        total_partners:       parseInt(partnerRes.rows[0].total)             || 0,
        total_introductions:  parseInt(introRes.rows[0].total)               || 0,
        partnerships_formed:  parseInt(introRes.rows[0].partnerships_formed) || 0,
        deals_in_progress:    parseInt(introRes.rows[0].deals_in_progress)   || 0,
        incubating_startups:  parseInt(startupRes.rows[0].incubating)        || 0,
      },
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch dashboard stats.' } });
  }
};

// ─── Partner management ───────────────────────────────────────────────────────

exports.deletePartner = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `DELETE FROM industry_partners WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Partner not found.' } });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('deletePartner error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete partner.' } });
  }
};

exports.updatePartnerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be active or inactive.' } });
    }
    const result = await db.query(
      `UPDATE industry_partners
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, sector, contact_phone AS contact, email, status, created_at`,
      [status, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Partner not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('updatePartnerStatus error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update partner.' } });
  }
};

// ─── Introduction management ──────────────────────────────────────────────────

exports.deleteIntroduction = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `DELETE FROM startup_introductions WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Introduction not found.' } });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('deleteIntroduction error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete introduction.' } });
  }
};
