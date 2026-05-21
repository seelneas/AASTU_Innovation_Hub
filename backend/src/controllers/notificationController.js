const db = require('../config/db');
const { resolveNotificationLink } = require('../utils/notificationLinks');

/**
 * Get notifications for the current user
 * GET /api/v1/notifications
 */
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const { unread_only, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT id, type, title, message, link, is_read, created_at
      FROM notifications
      WHERE user_id = $1
    `;
    const params = [userId];

    if (unread_only === 'true') {
      query += ` AND is_read = FALSE`;
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await db.query(query, params);
    const userRole = req.user.role;

    const data = result.rows.map((row) => ({
      ...row,
      link: resolveNotificationLink({
        link: row.link,
        title: row.title,
        message: row.message,
        role: userRole,
      }),
    }));

    // Get unread count
    const countResult = await db.query(
      'SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [userId]
    );

    res.json({
      success: true,
      data,
      unread_count: parseInt(countResult.rows[0].count)
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch notifications.' }
    });
  }
};

/**
 * Mark a notification as read
 * PATCH /api/v1/notifications/:id/read
 */
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Notification not found.' }
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update notification.' }
    });
  }
};

/**
 * Mark all notifications as read
 * PATCH /api/v1/notifications/read-all
 */
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;

    await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE',
      [userId]
    );

    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to update notifications.' }
    });
  }
};

/**
 * Create a notification (internal use / admin)
 * POST /api/v1/notifications
 */
exports.createNotification = async (req, res) => {
  try {
    const { user_id, type, title, message, link } = req.body;

    if (!user_id || !title || !message) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'user_id, title, and message are required.' }
      });
    }

    const result = await db.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [user_id, type || 'info', title, message, link || null]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Create notification error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create notification.' }
    });
  }
};

/**
 * Helper: create notification (non-HTTP, for internal use)
 */
exports.createNotificationInternal = async (userId, type, title, message, link = null) => {
  try {
    const roleRow = await db.query('SELECT role FROM users WHERE id = $1', [userId]);
    const role = roleRow.rows[0]?.role;
    const resolvedLink = resolveNotificationLink({ link, title, message, role });

    await db.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, type, title, message, resolvedLink]
    );
  } catch (error) {
    console.error('Internal notification creation error:', error);
  }
};
