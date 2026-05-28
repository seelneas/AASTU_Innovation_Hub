const db = require('../config/db');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { createNotificationInternal } = require('./notificationController');
const emailService = require('../services/emailService');

// ── Public: submit investor application (no auth required) ────────────────────

exports.submitApplication = async (req, res) => {
  try {
    const {
      company_name, company_type, investment_focus, description,
      rep_full_name, rep_title, rep_email, rep_phone,
      country, city, address, website_url,
    } = req.body;

    if (!company_name || !company_type || !rep_full_name || !rep_email) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'company_name, company_type, rep_full_name, and rep_email are required.' }
      });
    }

    const existing = await db.query(
      `SELECT id FROM investor_applications WHERE rep_email = $1 AND status IN ('pending', 'under_review')`,
      [rep_email.toLowerCase().trim()]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_APPLICATION', message: 'An active application already exists for this email address.' }
      });
    }

    const files = req.files || {};
    const getPath = (field) => files[field]?.[0]?.path || null;

    let focus = investment_focus;
    if (typeof focus === 'string') {
      try { focus = JSON.parse(focus); } catch { focus = [focus]; }
    }
    if (!Array.isArray(focus)) focus = [];

    const result = await db.query(
      `INSERT INTO investor_applications
         (company_name, company_type, investment_focus, description,
          rep_full_name, rep_title, rep_email, rep_phone,
          country, city, address, website_url,
          business_registration_path, tin_certificate_path, letter_of_intent_path,
          company_profile_path, representative_id_path)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING id, company_name, rep_email, status, created_at`,
      [
        company_name.trim(), company_type, focus, description || null,
        rep_full_name.trim(), rep_title || null, rep_email.toLowerCase().trim(), rep_phone || null,
        country || null, city || null, address || null, website_url || null,
        getPath('business_registration'), getPath('tin_certificate'), getPath('letter_of_intent'),
        getPath('company_profile'), getPath('representative_id'),
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully. You will be notified via email once reviewed.',
      data: result.rows[0],
    });
  } catch (err) {
    console.error('submitApplication error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit application.' } });
  }
};

// ── UIL: list investor applications ──────────────────────────────────────────

exports.listApplications = async (req, res) => {
  try {
    const { status, search } = req.query;
    const params = [];
    let where = 'WHERE 1=1';

    if (status && ['pending', 'under_review', 'approved', 'rejected'].includes(status)) {
      params.push(status);
      where += ` AND ia.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      where += ` AND (ia.company_name ILIKE $${idx} OR ia.rep_email ILIKE $${idx})`;
    }

    const result = await db.query(
      `SELECT ia.id, ia.company_name, ia.company_type, ia.investment_focus,
              ia.description, ia.rep_full_name, ia.rep_title, ia.rep_email, ia.rep_phone,
              ia.country, ia.city, ia.address, ia.website_url,
              ia.business_registration_path, ia.tin_certificate_path, ia.letter_of_intent_path,
              ia.company_profile_path, ia.representative_id_path,
              ia.status, ia.reviewer_notes, ia.created_at, ia.reviewed_at,
              u.full_name AS reviewer_name
       FROM investor_applications ia
       LEFT JOIN users u ON u.id = ia.reviewed_by
       ${where}
       ORDER BY
         CASE ia.status WHEN 'pending' THEN 0 WHEN 'under_review' THEN 1 ELSE 2 END,
         ia.created_at DESC`,
      params
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('listApplications error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch applications.' } });
  }
};

// ── UIL: get full application detail ─────────────────────────────────────────

exports.getApplicationDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT ia.*,
              u.full_name AS reviewer_name,
              cu.full_name AS created_user_name, cu.email AS created_user_email
       FROM investor_applications ia
       LEFT JOIN users u  ON u.id  = ia.reviewed_by
       LEFT JOIN users cu ON cu.id = ia.created_user_id
       WHERE ia.id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Application not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('getApplicationDetail error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch application.' } });
  }
};

// ── UIL: approve or reject application ───────────────────────────────────────

exports.reviewApplication = async (req, res) => {
  const { id } = req.params;
  const { status, reviewer_notes } = req.body;

  if (!['approved', 'rejected', 'under_review'].includes(status)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'status must be under_review, approved, or rejected.' }
    });
  }

  try {
    const appResult = await db.query(
      'SELECT * FROM investor_applications WHERE id = $1',
      [id]
    );
    if (appResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Application not found.' } });
    }
    const app = appResult.rows[0];

    if (app.status === 'approved') {
      return res.status(400).json({
        success: false,
        error: { code: 'ALREADY_APPROVED', message: 'This application is already approved.' }
      });
    }

    await db.query('BEGIN');

    await db.query(
      `UPDATE investor_applications
       SET status = $1, reviewer_notes = $2, reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4`,
      [status, reviewer_notes || null, req.user.id, id]
    );

    let newUserId = null;

    if (status === 'approved') {
      const existingUser = await db.query('SELECT id FROM users WHERE email = $1', [app.rep_email]);
      if (existingUser.rows.length > 0) {
        await db.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          error: { code: 'EMAIL_CONFLICT', message: 'A user account already exists for this email address.' }
        });
      }

      const tempPassword = crypto.randomBytes(8).toString('base64').slice(0, 12) + '!1';
      const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
      const passwordHash = await bcrypt.hash(tempPassword, saltRounds);

      const userResult = await db.query(
        `INSERT INTO users
           (full_name, email, role, password_hash, is_verified, must_change_password, department, phone)
         VALUES ($1, $2, 'INV', $3, true, true, $4, $5)
         RETURNING id`,
        [app.rep_full_name, app.rep_email, passwordHash, app.company_name, app.rep_phone || null]
      );
      newUserId = userResult.rows[0].id;

      await db.query(
        `INSERT INTO investor_companies
           (user_id, company_name, company_type, investment_focus, description, country, city, website_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          newUserId, app.company_name, app.company_type,
          app.investment_focus, app.description || null,
          app.country || null, app.city || null, app.website_url || null,
        ]
      );

      await db.query(
        `UPDATE investor_applications SET created_user_id = $1, updated_at = NOW() WHERE id = $2`,
        [newUserId, id]
      );

      await db.query('COMMIT');

      // Send invite email outside the transaction so a mail failure doesn't roll back user creation
      emailService.sendInvestorInvite(app.rep_email, app.rep_full_name, app.company_name, tempPassword)
        .catch(err => console.error('[EMAIL] Failed to send investor invite:', err));

      await createNotificationInternal(
        req.user.id, 'success',
        'Investor Application Approved',
        `${app.company_name} (${app.rep_email}) has been approved and an investor account created.`,
        '/dashboard/uil?tab=investor-applications'
      ).catch(() => {});

    } else {
      await db.query('COMMIT');
    }

    res.json({
      success: true,
      message: `Application ${status}.`,
      data: { id, status, created_user_id: newUserId },
    });

  } catch (err) {
    await db.query('ROLLBACK');
    console.error('reviewApplication error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to review application.' } });
  }
};

// ── INV: get own company profile ──────────────────────────────────────────────

exports.getMyCompany = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM investor_companies WHERE user_id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Company profile not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('getMyCompany error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch company profile.' } });
  }
};

// ── INV: update own company profile ──────────────────────────────────────────

exports.updateMyCompany = async (req, res) => {
  try {
    const { description, country, city, website_url, investment_focus } = req.body;

    let focus = investment_focus;
    if (typeof focus === 'string') {
      try { focus = JSON.parse(focus); } catch { focus = [focus]; }
    }

    const result = await db.query(
      `UPDATE investor_companies
       SET description = COALESCE($1, description),
           country = COALESCE($2, country),
           city = COALESCE($3, city),
           website_url = COALESCE($4, website_url),
           investment_focus = COALESCE($5, investment_focus),
           updated_at = NOW()
       WHERE user_id = $6
       RETURNING *`,
      [description || null, country || null, city || null, website_url || null, focus || null, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Company profile not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('updateMyCompany error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update company profile.' } });
  }
};

// ── INV: browse all incubating startups ──────────────────────────────────────

exports.browseStartups = async (req, res) => {
  try {
    const { stage } = req.query;
    const params = [req.user.id];
    let where = 'WHERE s.pipeline_stage >= 4';

    if (stage) {
      params.push(parseInt(stage));
      where += ` AND s.pipeline_stage = $${params.length}`;
    }

    const result = await db.query(
      `SELECT s.id, s.name, s.department, s.pipeline_stage, s.pipeline_status,
              s.notes AS tagline, s.founder_name, s.user_id AS founder_user_id,
              ia.short_summary AS description, ia.application_area,
              ii.id AS interest_id, ii.status AS interest_status
       FROM startups s
       LEFT JOIN innovation_applications ia ON ia.id = s.application_id
       LEFT JOIN investor_interests ii
         ON ii.startup_id = s.id AND ii.investor_id = $1
       ${where}
       ORDER BY s.pipeline_stage DESC, s.updated_at DESC`,
      params
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('browseStartups error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch startups.' } });
  }
};

// ── INV: express interest in a startup ───────────────────────────────────────

exports.expressInterest = async (req, res) => {
  try {
    const { startup_id, interest_type, message, investment_range } = req.body;

    if (!startup_id || !interest_type) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'startup_id and interest_type are required.' }
      });
    }

    const startup = await db.query(
      'SELECT s.id, s.name, s.user_id AS founder_user_id FROM startups s WHERE s.id = $1 AND s.pipeline_stage >= 4',
      [startup_id]
    );
    if (startup.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Startup not found or not in incubation.' }
      });
    }

    const result = await db.query(
      `INSERT INTO investor_interests (investor_id, startup_id, interest_type, message, investment_range)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (investor_id, startup_id) DO NOTHING
       RETURNING *`,
      [req.user.id, startup_id, interest_type, message || null, investment_range || null]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_INTEREST', message: 'You have already expressed interest in this startup.' }
      });
    }

    const s = startup.rows[0];
    const investor = await db.query('SELECT full_name FROM users WHERE id = $1', [req.user.id]);
    const investorName = investor.rows[0]?.full_name || 'An investor';

    // Notify the innovator with a link that opens the conversation with the investor
    await createNotificationInternal(
      s.founder_user_id, 'info',
      'New Investment Interest',
      `${investorName} has expressed interest in your startup "${s.name}". Click to start a conversation.`,
      `/messages?u=${req.user.id}`
    ).catch(() => {});

    // Notify all active UIL users
    const uilUsers = await db.query(`SELECT id FROM users WHERE role = 'UIL' AND is_active = true`);
    for (const u of uilUsers.rows) {
      await createNotificationInternal(
        u.id, 'info',
        'New Investor Interest',
        `${investorName} has expressed interest in ${s.name}.`,
        '/dashboard/uil?tab=investor-interests'
      ).catch(() => {});
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('expressInterest error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit interest.' } });
  }
};

// ── INV: list own interests ───────────────────────────────────────────────────

exports.getMyInterests = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ii.*, s.name AS startup_name, s.department, s.pipeline_stage,
              u.full_name AS uil_officer_name
       FROM investor_interests ii
       JOIN startups s ON s.id = ii.startup_id
       LEFT JOIN users u ON u.id = ii.introduced_by
       WHERE ii.investor_id = $1
       ORDER BY ii.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getMyInterests error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch interests.' } });
  }
};

// ── INV: get single interest detail ──────────────────────────────────────────

exports.getInterestDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT ii.*, s.name AS startup_name, s.department, s.pipeline_stage, s.notes AS startup_description,
              ic.company_name AS investor_company, u.full_name AS uil_officer_name
       FROM investor_interests ii
       JOIN startups s ON s.id = ii.startup_id
       JOIN investor_companies ic ON ic.user_id = ii.investor_id
       LEFT JOIN users u ON u.id = ii.introduced_by
       WHERE ii.id = $1 AND ii.investor_id = $2`,
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Interest not found.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('getInterestDetail error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch interest detail.' } });
  }
};

// ── UIL: list all investor interests ─────────────────────────────────────────

exports.listAllInterests = async (req, res) => {
  try {
    const { status } = req.query;
    const params = [];
    let where = 'WHERE 1=1';
    if (status) {
      params.push(status);
      where += ` AND ii.status = $${params.length}`;
    }

    const result = await db.query(
      `SELECT ii.*, s.name AS startup_name, s.department, s.pipeline_stage,
              ic.company_name AS investor_company, u_inv.email AS investor_email,
              u_uil.full_name AS uil_officer_name
       FROM investor_interests ii
       JOIN startups s ON s.id = ii.startup_id
       JOIN investor_companies ic ON ic.user_id = ii.investor_id
       JOIN users u_inv ON u_inv.id = ii.investor_id
       LEFT JOIN users u_uil ON u_uil.id = ii.introduced_by
       ${where}
       ORDER BY ii.created_at DESC`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('listAllInterests error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch interests.' } });
  }
};

// ── UIL: update investor interest status ──────────────────────────────────────

exports.updateInterestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, uil_notes } = req.body;
    const valid = ['pending', 'introduced', 'meeting_scheduled', 'partnership_formed', 'declined'];
    if (!status || !valid.includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid status value.' } });
    }

    let query;
    let values;

    if (status === 'introduced') {
      query = `UPDATE investor_interests
               SET status = $1, uil_notes = $2, introduced_by = $3, introduced_at = NOW(), updated_at = NOW()
               WHERE id = $4
               RETURNING *`;
      values = [status, uil_notes || null, req.user.id, id];
    } else {
      query = `UPDATE investor_interests
               SET status = $1, uil_notes = $2, introduced_by = $3, updated_at = NOW()
               WHERE id = $4
               RETURNING *`;
      values = [status, uil_notes || null, req.user.id, id];
    }

    const result = await db.query(query, values);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Interest not found.' } });
    }

    const interest = result.rows[0];
    await createNotificationInternal(
      interest.investor_id, 'info',
      'Investment Interest Updated',
      `Your interest status has been updated to: ${status.replace(/_/g, ' ')}.`,
      '/dashboard/investor?tab=interests'
    ).catch(() => {});

    res.json({ success: true, data: interest });
  } catch (err) {
    console.error('updateInterestStatus error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update interest.' } });
  }
};

// ── Coordinator: toggle seeking_investment on a startup ───────────────────────

exports.toggleSeekingInvestment = async (req, res) => {
  try {
    const { id } = req.params;
    const { seeking_investment } = req.body;

    if (typeof seeking_investment !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'seeking_investment must be a boolean.' }
      });
    }

    const result = await db.query(
      `UPDATE startups SET seeking_investment = $1, updated_at = NOW()
       WHERE id = $2 AND pipeline_stage >= 4
       RETURNING id, name, seeking_investment`,
      [seeking_investment, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Startup not found or not at incubation stage (4+).' }
      });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('toggleSeekingInvestment error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update startup.' } });
  }
};
