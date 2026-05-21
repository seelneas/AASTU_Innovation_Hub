const db = require('../config/db');
const { createNotificationInternal } = require('./notificationController');
const { mentorWorkspaceLink } = require('../utils/mentorNotificationLinks');

/**
 * GET /api/v1/resources/requests
 * Innovator: own requests. Coordinator: all requests.
 */
exports.listRequests = async (req, res) => {
  try {
    const { role, id: userId } = req.user;
    const { status, startup_id } = req.query;

    let query = `
      SELECT rr.*, s.name AS startup_name, u.full_name AS requested_by_name,
             m.full_name AS mentor_name
      FROM resource_requests rr
      JOIN startups s ON rr.startup_id = s.id
      JOIN users u ON rr.requested_by = u.id
      LEFT JOIN users m ON rr.mentor_id = m.id
    `;
    const params = [];
    const conditions = [];

    if (role === 'STU') {
      params.push(userId);
      conditions.push(`rr.requested_by = $${params.length}`);
    }
    if (startup_id) {
      params.push(startup_id);
      conditions.push(`rr.startup_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`rr.status = $${params.length}`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    query += ` ORDER BY rr.created_at DESC`;
    const result = await db.query(query, params);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('List resource requests error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch resource requests.' } });
  }
};

/**
 * POST /api/v1/resources/requests
 * Innovator submits a resource request
 */
exports.createRequest = async (req, res) => {
  try {
    const { startup_id, resource_type, title, description, quantity } = req.body;
    const userId = req.user.id;

    if (!startup_id || !resource_type || !title) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'startup_id, resource_type, and title are required.' } });
    }

    // Find the assigned mentor for this startup's application
    const mentorResult = await db.query(
      `SELECT ma.mentor_id FROM startups s
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.is_active = TRUE
       WHERE s.id = $1
       LIMIT 1`,
      [startup_id]
    );
    const mentorId = mentorResult.rows[0]?.mentor_id || null;

    const result = await db.query(
      `INSERT INTO resource_requests (startup_id, requested_by, resource_type, title, description, quantity, mentor_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [startup_id, userId, resource_type, title, description || null, quantity || null, mentorId]
    );

    // Notify the assigned mentor
    if (mentorId) {
      const startupResult = await db.query('SELECT name FROM startups WHERE id = $1', [startup_id]);
      const startupName = startupResult.rows[0]?.name || 'your startup';
      await createNotificationInternal(
        mentorId, 'info',
        `Resource request — ${startupName}`,
        `"${title}" needs your review. Open ${startupName} → Resources to approve, reject, or request changes.`,
        mentorWorkspaceLink(startup_id, 'resources')
      );
    }

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create resource request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create resource request.' } });
  }
};

/**
 * GET /api/v1/resources/requests/incoming
 * Mentor sees all pending requests for startups assigned to them
 */
exports.getIncomingRequests = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT rr.*, s.name AS startup_name, u.full_name AS requested_by_name
       FROM resource_requests rr
       JOIN startups s ON rr.startup_id = s.id
       JOIN users u ON rr.requested_by = u.id
       WHERE rr.mentor_id = $1
       ORDER BY rr.created_at DESC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get incoming requests error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch incoming requests.' } });
  }
};

/**
 * PATCH /api/v1/resources/requests/:id
 * Mentor approves, rejects, or requests revision with notes
 * Body: { status: 'approved'|'rejected'|'needs_revision', mentor_notes? }
 */
exports.reviewRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, mentor_notes } = req.body;
    const mentorId = req.user.id;

    if (!['approved', 'rejected', 'needs_revision'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be approved, rejected, or needs_revision.' } });
    }

    const result = await db.query(
      `UPDATE resource_requests
       SET status = $1, mentor_notes = $2, mentor_id = $3, reviewed_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND mentor_id = $3
       RETURNING *`,
      [status, mentor_notes || null, mentorId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found or not assigned to you.' } });
    }

    const req_ = result.rows[0];

    const notifType = status === 'approved' ? 'success' : status === 'needs_revision' ? 'warning' : 'error';
    const notifTitle = status === 'approved' ? 'Resource Request Approved'
      : status === 'needs_revision' ? 'Resource Request Needs Revision'
      : 'Resource Request Rejected';
    const notifMsg = status === 'needs_revision'
      ? `Your resource request "${req_.title}" requires revision.${mentor_notes ? ` Mentor notes: "${mentor_notes}"` : ''} Please update and resubmit.`
      : `Your resource request "${req_.title}" has been ${status}.${mentor_notes ? ` Notes: "${mentor_notes}"` : ''}`;

    await createNotificationInternal(req_.requested_by, notifType, notifTitle, notifMsg, '/dashboard/innovator?tab=resources');

    res.json({ success: true, data: req_ });
  } catch (err) {
    console.error('Review resource request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to review resource request.' } });
  }
};

/**
 * PATCH /api/v1/resources/requests/:id/resubmit
 * Innovator updates a needs_revision request and resubmits it
 * Body: { title?, description?, quantity?, resource_type? }
 */
exports.resubmitRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { title, description, quantity, resource_type } = req.body;

    const existing = await db.query(
      `SELECT * FROM resource_requests WHERE id = $1 AND requested_by = $2`,
      [id, userId]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Request not found.' } });
    }
    if (existing.rows[0].status !== 'needs_revision') {
      return res.status(400).json({ success: false, error: { code: 'INVALID_STATE', message: 'Only requests with needs_revision status can be resubmitted.' } });
    }

    const result = await db.query(
      `UPDATE resource_requests
       SET status = 'pending',
           title = COALESCE($1, title),
           description = COALESCE($2, description),
           quantity = COALESCE($3, quantity),
           resource_type = COALESCE($4, resource_type),
           mentor_notes = NULL,
           reviewed_at = NULL,
           revision_count = revision_count + 1,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [title || null, description || null, quantity || null, resource_type || null, id]
    );

    const updated = result.rows[0];

    if (updated.mentor_id) {
      const startupRow = await db.query('SELECT name FROM startups WHERE id = $1', [updated.startup_id]);
      const startupName = startupRow.rows[0]?.name || 'your startup';
      await createNotificationInternal(
        updated.mentor_id, 'info',
        `Resource resubmitted — ${startupName}`,
        `"${updated.title}" (revision #${updated.revision_count}) was updated. Review it under ${startupName} → Resources.`,
        mentorWorkspaceLink(updated.startup_id, 'resources')
      );
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Resubmit resource request error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to resubmit resource request.' } });
  }
};
