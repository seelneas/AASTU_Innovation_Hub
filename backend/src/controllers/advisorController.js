const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');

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
    // Include both: connection-accepted startups AND coordinator force-assigned startups
    const result = await db.query(
      `SELECT DISTINCT ON (s.id)
              ac.id AS connection_id, s.id AS startup_id, s.name AS startup_name,
              s.department, s.pipeline_stage, s.pipeline_status, s.application_id,
              s.notes AS description, s.budget_requested,
              u.full_name AS innovator_name, u.email AS innovator_email,
              CASE WHEN s.advisor_id = $1 AND ac.message = 'Assigned by coordinator'
                   THEN TRUE ELSE FALSE END AS coordinator_assigned
       FROM startups s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN advisor_connections ac ON ac.startup_id = s.id AND ac.advisor_id = $1 AND ac.status = 'accepted'
       WHERE (ac.id IS NOT NULL) OR (s.advisor_id = $1)
       ORDER BY s.id, ac.responded_at DESC NULLS LAST`,
      [req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get advisor startups error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch startups.' } });
  }
};


// ─── Advisor: Meetings ────────────────────────────────────────────────────────

/**
 * POST /api/v1/advisor/meetings
 * Schedule a meeting with an innovator for a connected startup.
 */
exports.scheduleMeeting = async (req, res) => {
  try {
    const { startup_id, title, description, scheduled_at, duration_minutes, location } = req.body;

    if (!startup_id || !title || !scheduled_at) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id, title, and scheduled_at are required.' } });
    }

    // Verify advisor is connected to this startup
    const conn = await db.query(
      `SELECT ac.id, s.user_id AS innovator_id, s.name AS startup_name, u.full_name AS advisor_name
       FROM advisor_connections ac
       JOIN startups s ON s.id = ac.startup_id
       JOIN users u ON u.id = ac.advisor_id
       WHERE ac.advisor_id = $1 AND ac.startup_id = $2 AND ac.status = 'accepted'`,
      [req.user.id, startup_id]
    );
    if (conn.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not connected to this startup.' } });
    }

    const { innovator_id, startup_name, advisor_name } = conn.rows[0];

    const result = await db.query(
      `INSERT INTO advisor_meetings (advisor_id, startup_id, title, description, scheduled_at, duration_minutes, location)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [req.user.id, startup_id, title, description || null, scheduled_at, duration_minutes || 60, location || null]
    );

    const meeting = result.rows[0];

    // Notify the innovator
    const meetingDate = new Date(scheduled_at).toLocaleString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
    await createNotificationInternal(
      innovator_id,
      'info',
      `Meeting Scheduled — ${title}`,
      `${advisor_name} has scheduled a meeting with you about "${startup_name}" on ${meetingDate}.${location ? ` Location: ${location}` : ''}`,
      '/dashboard/innovator?tab=incubation&subtab=meetings'
    );

    res.status(201).json({ success: true, data: meeting });
  } catch (err) {
    console.error('Schedule meeting error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to schedule meeting.' } });
  }
};

/**
 * GET /api/v1/advisor/meetings?startup_id=xxx
 * Get all meetings for a specific startup (advisor must be connected).
 */
exports.getMeetings = async (req, res) => {
  try {
    const { startup_id } = req.query;
    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }

    const result = await db.query(
      `SELECT m.*, u.full_name AS advisor_name
       FROM advisor_meetings m
       JOIN users u ON u.id = m.advisor_id
       WHERE m.advisor_id = $1 AND m.startup_id = $2
       ORDER BY m.scheduled_at ASC`,
      [req.user.id, startup_id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get meetings error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch meetings.' } });
  }
};

/**
 * PATCH /api/v1/advisor/meetings/:id/cancel
 * Cancel a scheduled meeting.
 */
exports.cancelMeeting = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await db.query(
      `UPDATE advisor_meetings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND advisor_id = $2 AND status = 'scheduled'
       RETURNING *`,
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Meeting not found or already cancelled.' } });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Cancel meeting error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to cancel meeting.' } });
  }
};

/**
 * GET /api/v1/advisor/meetings/my-startup?startup_id=xxx
 * Innovator: get all meetings scheduled for their startup.
 */
exports.getStartupMeetings = async (req, res) => {
  try {
    const { startup_id } = req.query;
    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }

    // Verify the requesting user owns this startup
    const ownership = await db.query(
      'SELECT id FROM startups WHERE id = $1 AND user_id = $2',
      [startup_id, req.user.id]
    );
    if (ownership.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not your startup.' } });
    }

    const result = await db.query(
      `SELECT m.*, u.full_name AS advisor_name, u.email AS advisor_email
       FROM advisor_meetings m
       JOIN users u ON u.id = m.advisor_id
       WHERE m.startup_id = $1
       ORDER BY m.scheduled_at ASC`,
      [startup_id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get startup meetings error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch meetings.' } });
  }
};

// ─── Advisor: Resource Library ────────────────────────────────────────────────

// Advisor uploads a resource for a specific startup they advise
exports.uploadResource = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'File is required.' } });
    }
    const { startup_id, title, description, resource_type } = req.body;
    if (!startup_id || !title || !resource_type) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id, title, and resource_type are required.' } });
    }
    if (!['video', 'document'].includes(resource_type)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'resource_type must be video or document.' } });
    }

    // Verify this advisor is connected to this startup
    const conn = await db.query(
      `SELECT id FROM advisor_connections WHERE advisor_id = $1 AND startup_id = $2 AND status = 'accepted'`,
      [req.user.id, startup_id]
    );
    if (conn.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not connected to this startup.' } });
    }

    const file_url = `/uploads/resources/${req.file.filename}`;
    const result = await db.query(
      `INSERT INTO advisor_resources (advisor_id, startup_id, title, description, resource_type, file_url, file_name, file_size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [req.user.id, startup_id, title, description || null, resource_type, file_url, req.file.originalname, req.file.size]
    );

    // Notify the innovator
    const startup = await db.query('SELECT user_id, name FROM startups WHERE id = $1', [startup_id]);
    if (startup.rows.length > 0) {
      await createNotificationInternal(
        startup.rows[0].user_id,
        'info',
        'New Resource Available',
        `Your advisor uploaded a new ${resource_type}: "${title}"`,
        `/dashboard/innovator?tab=incubation&subtab=development`
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Upload resource error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to upload resource.' } });
  }
};

// Advisor adds a YouTube/video link resource (no file upload)
exports.addVideoLink = async (req, res) => {
  try {
    const { startup_id, title, description, video_url } = req.body;
    if (!startup_id || !title || !video_url) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id, title, and video_url are required.' } });
    }

    // Basic YouTube URL validation
    const ytMatch = video_url.match(
      /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    if (!ytMatch) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Only YouTube URLs are supported (youtube.com or youtu.be).' } });
    }

    // Verify advisor is connected to this startup
    const conn = await db.query(
      `SELECT id FROM advisor_connections WHERE advisor_id = $1 AND startup_id = $2 AND status = 'accepted'`,
      [req.user.id, startup_id]
    );
    if (conn.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not connected to this startup.' } });
    }

    const result = await db.query(
      `INSERT INTO advisor_resources (advisor_id, startup_id, title, description, resource_type, video_url)
       VALUES ($1, $2, $3, $4, 'video_link', $5)
       RETURNING *`,
      [req.user.id, startup_id, title, description || null, video_url]
    );

    // Notify innovator
    const startup = await db.query('SELECT user_id, name FROM startups WHERE id = $1', [startup_id]);
    if (startup.rows.length > 0) {
      await createNotificationInternal(
        startup.rows[0].user_id,
        'info',
        'New Video Resource Available',
        `Your advisor shared a video: "${title}"`,
        `/dashboard/innovator?tab=incubation&subtab=development`
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Add video link error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to add video link.' } });
  }
};

// Advisor lists resources they uploaded for their startups
exports.getMyResources = async (req, res) => {
  try {
    const { startup_id } = req.query;
    const params = [req.user.id];
    let filter = '';
    if (startup_id) {
      params.push(startup_id);
      filter = `AND ar.startup_id = $${params.length}`;
    }
    const result = await db.query(
      `SELECT ar.*, s.name AS startup_name
       FROM advisor_resources ar
       JOIN startups s ON s.id = ar.startup_id
       WHERE ar.advisor_id = $1 ${filter}
       ORDER BY ar.created_at DESC`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get resources error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch resources.' } });
  }
};

// Advisor deletes one of their resources
exports.deleteResource = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM advisor_resources WHERE id = $1 AND advisor_id = $2 RETURNING id',
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Resource not found.' } });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('Delete resource error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete resource.' } });
  }
};

// ─── Advisor: BD Document Reviews ────────────────────────────────────────────

// Advisor lists document review submissions for their startups
exports.getReviewSubmissions = async (req, res) => {
  try {
    const { startup_id } = req.query;
    const params = [req.user.id];
    let filter = '';
    if (startup_id) {
      params.push(startup_id);
      filter = `AND r.startup_id = $${params.length}`;
    }
    const result = await db.query(
      `SELECT r.*, s.name AS startup_name, u.full_name AS innovator_name,
              COALESCE(
                json_agg(c ORDER BY c.created_at ASC) FILTER (WHERE c.id IS NOT NULL),
                '[]'
              ) AS comments
       FROM bd_document_reviews r
       JOIN startups s ON s.id = r.startup_id
       JOIN users u ON u.id = r.innovator_id
       LEFT JOIN bd_review_comments c ON c.review_id = r.id
       WHERE r.advisor_id = $1 ${filter}
       GROUP BY r.id, s.name, u.full_name
       ORDER BY r.submitted_at DESC`,
      params
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get review submissions error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch submissions.' } });
  }
};

// Advisor posts a comment/feedback on a review submission and optionally updates status
exports.commentOnReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { comment, status } = req.body;
    if (!comment || !comment.trim()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'comment is required.' } });
    }

    // Verify advisor owns this review assignment
    const review = await db.query(
      'SELECT * FROM bd_document_reviews WHERE id = $1 AND advisor_id = $2',
      [id, req.user.id]
    );
    if (review.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Review not found.' } });
    }

    let file_url = null;
    let file_name = null;
    if (req.file) {
      file_url = `/uploads/bd-reviews/${req.file.filename}`;
      file_name = req.file.originalname;
    }

    const newComment = await db.query(
      `INSERT INTO bd_review_comments (review_id, author_id, author_role, comment, file_url, file_name)
       VALUES ($1, $2, 'advisor', $3, $4, $5)
       RETURNING *`,
      [id, req.user.id, comment.trim(), file_url, file_name]
    );

    // Update review status if provided
    const validStatuses = ['in_review', 'reviewed', 'revision_requested'];
    if (status && validStatuses.includes(status)) {
      await db.query(
        'UPDATE bd_document_reviews SET status = $1, updated_at = NOW() WHERE id = $2',
        [status, id]
      );
    } else {
      await db.query(
        `UPDATE bd_document_reviews SET status = 'in_review', updated_at = NOW() WHERE id = $1 AND status = 'pending'`,
        [id]
      );
    }

    // Notify innovator
    const row = review.rows[0];
    await createNotificationInternal(
      row.innovator_id,
      'info',
      'Advisor Feedback Received',
      `Your advisor commented on "${row.title}"`,
      `/dashboard/innovator?tab=incubation&subtab=development`
    );

    res.status(201).json({ success: true, data: newComment.rows[0] });
  } catch (err) {
    console.error('Comment on review error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to post comment.' } });
  }
};

// ─── Innovator: Resource Library (read-only) ──────────────────────────────────

// Innovator fetches resources uploaded by their advisor for a given startup
exports.getStartupResources = async (req, res) => {
  try {
    const { startup_id } = req.query;
    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }
    // Verify ownership
    const own = await db.query('SELECT id FROM startups WHERE id = $1 AND user_id = $2', [startup_id, req.user.id]);
    if (own.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not your startup.' } });
    }
    const result = await db.query(
      `SELECT ar.*, u.full_name AS advisor_name
       FROM advisor_resources ar
       JOIN users u ON u.id = ar.advisor_id
       WHERE ar.startup_id = $1
       ORDER BY ar.created_at DESC`,
      [startup_id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get startup resources error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch resources.' } });
  }
};

// ─── Innovator: BD Document Reviews ──────────────────────────────────────────

// Innovator submits a document for advisor review
exports.submitDocumentReview = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'File is required.' } });
    }
    const { startup_id, title, description } = req.body;
    if (!startup_id || !title) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id and title are required.' } });
    }
    // Verify ownership
    const own = await db.query('SELECT id FROM startups WHERE id = $1 AND user_id = $2', [startup_id, req.user.id]);
    if (own.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not your startup.' } });
    }
    // Find accepted advisor for this startup
    const advisorRow = await db.query(
      `SELECT ac.advisor_id FROM advisor_connections ac
       WHERE ac.startup_id = $1 AND ac.status = 'accepted'
       LIMIT 1`,
      [startup_id]
    );
    const advisor_id = advisorRow.rows.length > 0 ? advisorRow.rows[0].advisor_id : null;

    const file_url = `/uploads/bd-reviews/${req.file.filename}`;
    const result = await db.query(
      `INSERT INTO bd_document_reviews (startup_id, innovator_id, advisor_id, title, description, file_url, file_name, file_size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [startup_id, req.user.id, advisor_id, title, description || null, file_url, req.file.originalname, req.file.size]
    );

    // Notify advisor if assigned
    if (advisor_id) {
      const startup = await db.query('SELECT name FROM startups WHERE id = $1', [startup_id]);
      await createNotificationInternal(
        advisor_id,
        'info',
        'Document Submitted for Review',
        `${startup.rows[0]?.name ?? 'A startup'} submitted "${title}" for your feedback`,
        `/dashboard/advisor?tab=reviews`
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Submit document review error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit document.' } });
  }
};

// Innovator fetches their own review submissions with all comments
exports.getMyReviewSubmissions = async (req, res) => {
  try {
    const { startup_id } = req.query;
    if (!startup_id) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id is required.' } });
    }
    const own = await db.query('SELECT id FROM startups WHERE id = $1 AND user_id = $2', [startup_id, req.user.id]);
    if (own.rows.length === 0) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not your startup.' } });
    }
    const result = await db.query(
      `SELECT r.*, u.full_name AS advisor_name,
              COALESCE(
                json_agg(c ORDER BY c.created_at ASC) FILTER (WHERE c.id IS NOT NULL),
                '[]'
              ) AS comments
       FROM bd_document_reviews r
       LEFT JOIN users u ON u.id = r.advisor_id
       LEFT JOIN bd_review_comments c ON c.review_id = r.id
       WHERE r.startup_id = $1 AND r.innovator_id = $2
       GROUP BY r.id, u.full_name
       ORDER BY r.submitted_at DESC`,
      [startup_id, req.user.id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get my review submissions error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch submissions.' } });
  }
};

// Innovator adds a reply comment to one of their review submissions
exports.replyToReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { comment } = req.body;
    if (!comment || !comment.trim()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'comment is required.' } });
    }
    // Verify this review belongs to the innovator
    const review = await db.query(
      'SELECT * FROM bd_document_reviews WHERE id = $1 AND innovator_id = $2',
      [id, req.user.id]
    );
    if (review.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Review not found.' } });
    }

    let file_url = null;
    let file_name = null;
    if (req.file) {
      file_url = `/uploads/bd-reviews/${req.file.filename}`;
      file_name = req.file.originalname;
    }

    const newComment = await db.query(
      `INSERT INTO bd_review_comments (review_id, author_id, author_role, comment, file_url, file_name)
       VALUES ($1, $2, 'innovator', $3, $4, $5)
       RETURNING *`,
      [id, req.user.id, comment.trim(), file_url, file_name]
    );

    // Reset status to in_review so advisor knows there's a new reply
    await db.query(
      `UPDATE bd_document_reviews SET status = 'in_review', updated_at = NOW() WHERE id = $1`,
      [id]
    );

    // Notify advisor
    const row = review.rows[0];
    if (row.advisor_id) {
      await createNotificationInternal(
        row.advisor_id,
        'info',
        'Innovator Replied to Review',
        `The innovator replied on "${row.title}"`,
        `/dashboard/advisor?tab=reviews`
      );
    }

    res.status(201).json({ success: true, data: newComment.rows[0] });
  } catch (err) {
    console.error('Reply to review error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to post reply.' } });
  }
};

// ─── Innovator: Request coordinator help with advisor assignment ──────────────

exports.requestCoordinatorHelp = async (req, res) => {
  try {
    const { message } = req.body;
    const innovatorId = req.user.id;

    const startupRow = await db.query(
      `SELECT id, name FROM startups WHERE user_id = $1 LIMIT 1`,
      [innovatorId]
    );
    if (startupRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No startup found.' } });
    }
    const startup = startupRow.rows[0];

    // Count how many connections were declined
    const rejectionCount = await db.query(
      `SELECT COUNT(*) FROM advisor_connections WHERE startup_id = $1 AND status = 'declined'`,
      [startup.id]
    );

    const result = await db.query(
      `INSERT INTO advisor_assignment_requests (startup_id, innovator_id, message, rejection_count)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (startup_id) DO UPDATE
         SET message = EXCLUDED.message,
             rejection_count = EXCLUDED.rejection_count,
             status = 'pending',
             updated_at = NOW()
       RETURNING *`,
      [startup.id, innovatorId, message || null, parseInt(rejectionCount.rows[0].count)]
    );

    // Notify all coordinators
    const coordinators = await db.query(`SELECT id FROM users WHERE role = 'CRD'`);
    await Promise.all(coordinators.rows.map(crd =>
      createNotificationInternal(
        crd.id, 'warning',
        'Innovator Needs Advisor Help',
        `"${startup.name}" is struggling to get an advisor and is requesting your help. Check the Advisors tab.`,
        '/dashboard/coordinator?tab=advisors'
      )
    ));

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Request coordinator help error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to send request.' } });
  }
};

exports.getMyAssignmentRequest = async (req, res) => {
  try {
    const startupRow = await db.query(
      `SELECT id FROM startups WHERE user_id = $1 LIMIT 1`,
      [req.user.id]
    );
    if (startupRow.rows.length === 0) {
      return res.json({ success: true, data: null });
    }

    const result = await db.query(
      `SELECT aar.*, u.full_name AS fulfilled_by_name
       FROM advisor_assignment_requests aar
       LEFT JOIN users u ON u.id = aar.fulfilled_by
       WHERE aar.startup_id = $1`,
      [startupRow.rows[0].id]
    );

    res.json({ success: true, data: result.rows[0] || null });
  } catch (err) {
    console.error('Get assignment request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch request.' } });
  }
};
