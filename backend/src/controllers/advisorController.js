const crypto = require('crypto');
const bcrypt = require('bcrypt');
const db = require('../config/db');
const { generateAccessToken, generateRefreshToken } = require('../utils/tokens');
const { createNotificationInternal } = require('./notificationController');

// ─── Coordinator: Generate invite link ───────────────────────────────────────

exports.generateInvite = async (req, res) => {
  try {
    const { email, expires_in_days = 7 } = req.body;
    const coordinatorId = req.user.id;

    const token = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + expires_in_days * 24 * 60 * 60 * 1000);

    const result = await db.query(
      `INSERT INTO advisor_invites (token, email, created_by, expires_at)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [token, email || null, coordinatorId, expiresAt]
    );

    const inviteUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/register-advisor?token=${token}`;
    res.status(201).json({ success: true, data: { ...result.rows[0], invite_url: inviteUrl } });
  } catch (err) {
    console.error('Generate invite error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to generate invite.' } });
  }
};

exports.listInvites = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ai.*, u.full_name AS used_by_name, c.full_name AS created_by_name
       FROM advisor_invites ai
       LEFT JOIN users u ON u.id = ai.used_by
       JOIN users c ON c.id = ai.created_by
       ORDER BY ai.created_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List invites error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch invites.' } });
  }
};

// ─── Public: Register via invite token ───────────────────────────────────────

exports.registerViaInvite = async (req, res) => {
  try {
    const { token, full_name, email, password, department, phone, institution } = req.body;

    if (!token || !full_name || !email || !password) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'token, full_name, email, and password are required.' } });
    }

    const inviteRow = await db.query(
      `SELECT * FROM advisor_invites WHERE token = $1 AND used_by IS NULL AND expires_at > NOW()`,
      [token]
    );
    if (inviteRow.rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Invite token is invalid or has expired.' } });
    }
    const invite = inviteRow.rows[0];

    const existing = await db.query(`SELECT id FROM users WHERE email = $1`, [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ success: false, error: { code: 'AUTH_001', message: 'Email already registered.' } });
    }

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    const userResult = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role, department, phone, is_verified)
       VALUES ($1, $2, $3, 'ADV', $4, $5, TRUE) RETURNING id, email, full_name, role`,
      [full_name, email, password_hash, department || null, phone || null]
    );
    const user = userResult.rows[0];

    // Mark invite as used
    await db.query(
      `UPDATE advisor_invites SET used_by = $1, used_at = NOW() WHERE id = $2`,
      [user.id, invite.id]
    );

    // Create empty advisor profile
    await db.query(
      `INSERT INTO advisor_profiles (user_id, institution) VALUES ($1, $2)
       ON CONFLICT (user_id) DO NOTHING`,
      [user.id, institution || null]
    );

    const accessTokenData = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    res.status(201).json({
      success: true,
      message: 'Advisor registered successfully.',
      data: {
        access_token: accessTokenData.token,
        refresh_token: refreshToken,
        expires_in: parseInt(process.env.ACCESS_TOKEN_EXPIRY) || 900,
        token_type: 'Bearer',
        user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role, is_verified: true }
      }
    });
  } catch (err) {
    console.error('Register via invite error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to register advisor.' } });
  }
};

// ─── Advisor: Profile ─────────────────────────────────────────────────────────

exports.getMyProfile = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ap.*, u.full_name, u.email, u.department, u.phone
       FROM advisor_profiles ap
       JOIN users u ON u.id = ap.user_id
       WHERE ap.user_id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      // Auto-create empty profile
      const created = await db.query(
        `INSERT INTO advisor_profiles (user_id) VALUES ($1) RETURNING *`,
        [req.user.id]
      );
      const userRow = await db.query(`SELECT full_name, email, department, phone FROM users WHERE id = $1`, [req.user.id]);
      return res.json({ success: true, data: { ...created.rows[0], ...userRow.rows[0] } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Get advisor profile error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch profile.' } });
  }
};

exports.updateMyProfile = async (req, res) => {
  try {
    const { bio, expertise_areas, linkedin_url, institution, years_experience, is_available } = req.body;

    // Upsert profile
    const result = await db.query(
      `INSERT INTO advisor_profiles (user_id, bio, expertise_areas, linkedin_url, institution, years_experience, is_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET
         bio = EXCLUDED.bio,
         expertise_areas = EXCLUDED.expertise_areas,
         linkedin_url = EXCLUDED.linkedin_url,
         institution = EXCLUDED.institution,
         years_experience = EXCLUDED.years_experience,
         is_available = EXCLUDED.is_available,
         updated_at = NOW()
       RETURNING *`,
      [
        req.user.id,
        bio || null,
        expertise_areas || [],
        linkedin_url || null,
        institution || null,
        years_experience || 0,
        is_available !== undefined ? is_available : true
      ]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update advisor profile error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update profile.' } });
  }
};

// ─── Public: List available advisors ─────────────────────────────────────────

exports.listAvailable = async (req, res) => {
  try {
    const { department, expertise } = req.query;
    let query = `
      SELECT ap.*, u.full_name, u.email, u.department
      FROM advisor_profiles ap
      JOIN users u ON u.id = ap.user_id
      WHERE u.role = 'ADV' AND ap.is_available = TRUE
    `;
    const params = [];

    if (department) {
      params.push(department);
      query += ` AND u.department = $${params.length}`;
    }
    if (expertise) {
      params.push(`%${expertise}%`);
      query += ` AND EXISTS (SELECT 1 FROM unnest(ap.expertise_areas) t WHERE t ILIKE $${params.length})`;
    }
    query += ` ORDER BY ap.years_experience DESC`;

    const result = await db.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List available advisors error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch advisors.' } });
  }
};

// ─── Connections ──────────────────────────────────────────────────────────────

exports.requestConnection = async (req, res) => {
  try {
    const { advisor_id, message } = req.body;
    const innovatorId = req.user.id;

    if (!advisor_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'advisor_id is required.' } });
    }

    const startupRow = await db.query(`SELECT id, name, is_competition_winner FROM startups WHERE user_id = $1 LIMIT 1`, [innovatorId]);
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No startup found for this user.' } });
    }
    const startup = startupRow.rows[0];

    if (!startup.is_competition_winner) {
      return res.status(403).json({ success: false, error: { code: 'WINNERS_ONLY', message: 'Advisor connections are available to competition winners only.' } });
    }

    // Check advisor exists
    const advisorRow = await db.query(`SELECT id, full_name FROM users WHERE id = $1 AND role = 'ADV'`, [advisor_id]);
    if (advisorRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Advisor not found.' } });
    }

    const result = await db.query(
      `INSERT INTO advisor_connections (startup_id, advisor_id, requested_by, message)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (startup_id, advisor_id) DO NOTHING
       RETURNING *`,
      [startup.id, advisor_id, innovatorId, message || null]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'Connection request already sent.' } });
    }

    await createNotificationInternal(
      advisor_id, 'info',
      'New Connection Request',
      `"${startup.name}" has sent you a connection request.`,
      '/dashboard/advisor?tab=connections'
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Request connection error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to send connection request.' } });
  }
};

exports.getIncomingConnections = async (req, res) => {
  try {
    const result = await db.query(
      `SELECT ac.*, s.name AS startup_name, s.department AS startup_department,
              s.pipeline_stage, s.pipeline_status, s.founder_name, s.budget_requested,
              ia.project_title, ia.short_summary AS startup_description,
              ia.application_area, ia.general_objective, ia.specific_objectives,
              u.full_name AS innovator_name, u.email AS innovator_email
       FROM advisor_connections ac
       JOIN startups s ON s.id = ac.startup_id
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN users u ON u.id = ac.requested_by
       WHERE ac.advisor_id = $1
       ORDER BY ac.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get incoming connections error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch connections.' } });
  }
};

// ─── Advisor: Browse incubation-stage projects ────────────────────────────────

exports.browseIncubationProjects = async (req, res) => {
  try {
    const advisorId = req.user.id;

    const result = await db.query(
      `SELECT s.id, s.name, s.department, s.founder_name, s.pipeline_stage,
              s.pipeline_status, s.notes AS description, s.budget_requested,
              s.application_id,
              u.email AS innovator_email,
              ac.id AS request_id, ac.status AS request_status
       FROM startups s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN advisor_connections ac ON ac.startup_id = s.id AND ac.advisor_id = $1
       WHERE s.pipeline_status = 'incubating'
         AND s.is_competition_winner = TRUE
         AND NOT EXISTS (
           SELECT 1 FROM advisor_connections ac2
           WHERE ac2.startup_id = s.id AND ac2.status = 'accepted'
         )
       ORDER BY s.created_at DESC`,
      [advisorId]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Browse incubation projects error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch projects.' } });
  }
};

// ─── Advisor: Request to advise a startup ────────────────────────────────────

exports.requestToAdvise = async (req, res) => {
  try {
    const { startup_id, message } = req.body;
    const advisorId = req.user.id;

    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }

    const startupRow = await db.query(
      `SELECT id, name, user_id FROM startups
       WHERE id = $1 AND pipeline_status = 'incubating' AND is_competition_winner = TRUE`,
      [startup_id]
    );
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Startup not found, not in incubation stage, or not a competition winner.' } });
    }
    const startup = startupRow.rows[0];

    const existingAccepted = await db.query(
      `SELECT id FROM advisor_connections WHERE startup_id = $1 AND status = 'accepted'`,
      [startup_id]
    );
    if (existingAccepted.rows.length > 0) {
      return res.status(409).json({ success: false, error: { code: 'CONFLICT', message: 'This startup already has an accepted advisor.' } });
    }

    const result = await db.query(
      `INSERT INTO advisor_connections (startup_id, advisor_id, requested_by, message)
       VALUES ($1, $2, $2, $3)
       ON CONFLICT (startup_id, advisor_id) DO NOTHING
       RETURNING *`,
      [startup_id, advisorId, message || null]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'You already sent a request for this startup.' } });
    }

    await createNotificationInternal(
      startup.user_id, 'info',
      'Advisor Request Received',
      `An advisor has requested to join your project "${startup.name}". Review and respond in your Advisors page.`,
      '/dashboard/innovator/advisors?tab=offers'
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Request to advise error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to send request.' } });
  }
};

// ─── Innovator: See advisor-initiated requests ────────────────────────────────

exports.getAdvisorOffers = async (req, res) => {
  try {
    const innovatorId = req.user.id;

    const startupRow = await db.query(
      `SELECT id FROM startups WHERE user_id = $1 LIMIT 1`,
      [innovatorId]
    );
    if (startupRow.rows.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const result = await db.query(
      `SELECT ac.*,
              u.full_name AS advisor_name, u.email AS advisor_email, u.department AS advisor_department,
              ap.bio, ap.expertise_areas, ap.institution, ap.years_experience, ap.linkedin_url
       FROM advisor_connections ac
       JOIN users u ON u.id = ac.advisor_id
       LEFT JOIN advisor_profiles ap ON ap.user_id = ac.advisor_id
       WHERE ac.startup_id = $1 AND ac.requested_by = ac.advisor_id
       ORDER BY ac.created_at DESC`,
      [startupRow.rows[0].id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get advisor offers error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch advisor offers.' } });
  }
};

// ─── Innovator: Respond to advisor-initiated request ─────────────────────────

exports.respondToAdvisorOffer = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const innovatorId = req.user.id;

    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be accepted or declined.' } });
    }

    const connRow = await db.query(
      `SELECT ac.*, s.name AS startup_name, u.full_name AS advisor_full_name
       FROM advisor_connections ac
       JOIN startups s ON s.id = ac.startup_id AND s.user_id = $1
       JOIN users u ON u.id = ac.advisor_id
       WHERE ac.id = $2 AND ac.requested_by = ac.advisor_id AND ac.status = 'pending'`,
      [innovatorId, id]
    );
    if (connRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Offer not found.' } });
    }
    const conn = connRow.rows[0];

    const result = await db.query(
      `UPDATE advisor_connections SET status = $1, responded_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id]
    );

    if (status === 'accepted') {
      await db.query(
        `UPDATE startups SET advisor_connection_id = $1 WHERE id = $2`,
        [id, conn.startup_id]
      );
    }

    await createNotificationInternal(
      conn.advisor_id,
      status === 'accepted' ? 'success' : 'info',
      status === 'accepted' ? 'Advising Request Accepted' : 'Advising Request Declined',
      status === 'accepted'
        ? `"${conn.startup_name}" accepted your advising request. You can now collaborate on incubation documents.`
        : `"${conn.startup_name}" declined your advising request.`,
      '/dashboard/advisor?tab=startups'
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Respond to advisor offer error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update offer.' } });
  }
};

exports.respondConnection = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'accepted' | 'declined'

    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be accepted or declined.' } });
    }

    const connRow = await db.query(
      `SELECT ac.*, s.name AS startup_name, s.user_id AS innovator_id
       FROM advisor_connections ac
       JOIN startups s ON s.id = ac.startup_id
       WHERE ac.id = $1 AND ac.advisor_id = $2`,
      [id, req.user.id]
    );
    if (connRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Connection request not found.' } });
    }
    const conn = connRow.rows[0];

    const result = await db.query(
      `UPDATE advisor_connections SET status = $1, responded_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id]
    );

    // If accepted, update startup's advisor_connection_id
    if (status === 'accepted') {
      await db.query(
        `UPDATE startups SET advisor_connection_id = $1 WHERE id = $2`,
        [id, conn.startup_id]
      );
    }

    await createNotificationInternal(
      conn.innovator_id, status === 'accepted' ? 'success' : 'info',
      status === 'accepted' ? 'Connection Accepted' : 'Connection Declined',
      status === 'accepted'
        ? `Your connection request has been accepted. You can now collaborate on incubation documents.`
        : `Your connection request was declined.`,
      '/dashboard/innovator?tab=incubation'
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Respond connection error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update connection.' } });
  }
};

exports.getMyConnections = async (req, res) => {
  try {
    // For innovator: connections for their startup
    const startupRow = await db.query(`SELECT id FROM startups WHERE user_id = $1 LIMIT 1`, [req.user.id]);
    if (startupRow.rows.length === 0) {
      return res.json({ success: true, data: [] });
    }
    const result = await db.query(
      `SELECT ac.*, u.full_name AS advisor_name, u.email AS advisor_email,
              ap.bio, ap.expertise_areas, ap.institution, ap.years_experience, ap.linkedin_url
       FROM advisor_connections ac
       JOIN users u ON u.id = ac.advisor_id
       LEFT JOIN advisor_profiles ap ON ap.user_id = ac.advisor_id
       WHERE ac.startup_id = $1
       ORDER BY ac.created_at DESC`,
      [startupRow.rows[0].id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get my connections error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch connections.' } });
  }
};

exports.getMyStartups = async (req, res) => {
  try {
    // For advisor: accepted startup connections
    const result = await db.query(
      `SELECT ac.id AS connection_id, s.id AS startup_id, s.name AS startup_name,
              s.department, s.pipeline_stage, s.pipeline_status,
              u.full_name AS innovator_name, u.email AS innovator_email
       FROM advisor_connections ac
       JOIN startups s ON s.id = ac.startup_id
       JOIN users u ON u.id = s.user_id
       WHERE ac.advisor_id = $1 AND ac.status = 'accepted'
       ORDER BY ac.responded_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get advisor startups error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch startups.' } });
  }
};

// ─── Validate token (public) ──────────────────────────────────────────────────

exports.validateInviteToken = async (req, res) => {
  try {
    const { token } = req.params;
    const result = await db.query(
      `SELECT id, email, expires_at, used_by FROM advisor_invites WHERE token = $1`,
      [token]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Token not found.' } });
    }
    const invite = result.rows[0];
    if (invite.used_by) {
      return res.status(400).json({ success: false, error: { code: 'USED', message: 'This invite has already been used.' } });
    }
    if (new Date(invite.expires_at) < new Date()) {
      return res.status(400).json({ success: false, error: { code: 'EXPIRED', message: 'This invite has expired.' } });
    }
    res.json({ success: true, data: { email: invite.email, expires_at: invite.expires_at } });
  } catch (err) {
    console.error('Validate invite token error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to validate token.' } });
  }
};
