const db = require('../config/db');

/**
 * List conversations for the current user
 * GET /api/v1/chat/conversations
 */
exports.listConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 30;
    const offset = parseInt(req.query.offset) || 0;

    const result = await db.query(
      `SELECT
         c.id,
         c.title,
         c.updated_at,
         cp_me.last_read_at,
         (SELECT COUNT(*)
          FROM messages m2
          WHERE m2.conversation_id = c.id
            AND m2.sent_at > cp_me.last_read_at
            AND m2.deleted_at IS NULL
            AND m2.sender_id != $1
         ) AS unread_count,
         (SELECT row_to_json(msg_data)
          FROM (
            SELECT m.body, m.sent_at, u2.full_name AS sender_name
            FROM messages m
            JOIN users u2 ON u2.id = m.sender_id
            WHERE m.conversation_id = c.id AND m.deleted_at IS NULL
            ORDER BY m.sent_at DESC LIMIT 1
          ) msg_data
         ) AS last_message,
         (SELECT json_agg(p_data)
          FROM (
            SELECT u3.id, u3.full_name AS name, u3.role
            FROM conversation_participants cp3
            JOIN users u3 ON u3.id = cp3.user_id
            WHERE cp3.conversation_id = c.id AND cp3.user_id != $1
          ) p_data
         ) AS other_participants
       FROM conversations c
       JOIN conversation_participants cp_me
         ON cp_me.conversation_id = c.id AND cp_me.user_id = $1
       ORDER BY c.updated_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('listConversations error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch conversations.' }
    });
  }
};

/**
 * Get messages in a conversation (paginated)
 * GET /api/v1/chat/conversations/:id/messages
 */
exports.getMessages = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id: conversationId } = req.params;
    const { before } = req.query;
    const limit = parseInt(req.query.limit) || 50;

    // Verify participant
    const check = await db.query(
      'SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
      [conversationId, userId]
    );
    if (check.rowCount === 0) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not a participant in this conversation.' }
      });
    }

    const params = [conversationId, limit + 1];
    let whereClause = 'WHERE m.conversation_id = $1 AND m.deleted_at IS NULL';
    if (before) {
      whereClause += ` AND m.sent_at < $${params.length + 1}`;
      params.push(before);
    }

    const result = await db.query(
      `SELECT m.id, m.conversation_id, m.body, m.sent_at, m.deleted_at,
              u.id AS sender_id, u.full_name AS sender_name, u.role AS sender_role
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       ${whereClause}
       ORDER BY m.sent_at DESC
       LIMIT $2`,
      params
    );

    const hasMore = result.rows.length > limit;
    const messages = hasMore ? result.rows.slice(0, limit) : result.rows;

    // The other participant's last_read_at lets the frontend determine read status
    // for messages sent by the current user
    const otherReadResult = await db.query(
      `SELECT MAX(last_read_at) AS other_last_read_at
       FROM conversation_participants
       WHERE conversation_id = $1 AND user_id != $2`,
      [conversationId, userId]
    );
    const other_last_read_at = otherReadResult.rows[0]?.other_last_read_at ?? null;

    res.json({ success: true, data: { messages, has_more: hasMore, other_last_read_at } });
  } catch (error) {
    console.error('getMessages error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch messages.' }
    });
  }
};

/**
 * Check if caller is allowed to message targetUserId based on platform relationships.
 * Returns true if allowed, false otherwise.
 */
async function canMessage(callerRole, callerId, targetId, targetRole) {
  if (callerId === targetId) return false;

  // CRD and SADMIN can message anyone
  if (callerRole === 'CRD' || callerRole === 'SADMIN') return true;

  switch (callerRole) {
    case 'STU': {
      // Can message coordinator
      if (targetRole === 'CRD') return true;
      // Can message assigned mentor
      if (targetRole === 'MTR') {
        const r = await db.query(
          `SELECT 1 FROM mentor_assignments ma
           JOIN innovation_applications ia ON ia.id = ma.application_id
           WHERE ia.user_id = $1 AND ma.mentor_id = $2 AND ma.is_active = TRUE`,
          [callerId, targetId]
        );
        if (r.rowCount > 0) return true;
      }
      // Can message accepted advisor
      if (targetRole === 'ADV') {
        const r = await db.query(
          `SELECT 1 FROM advisor_connections ac
           JOIN startups s ON s.id = ac.startup_id
           WHERE s.user_id = $1 AND ac.advisor_id = $2 AND ac.status = 'accepted'`,
          [callerId, targetId]
        );
        if (r.rowCount > 0) return true;
      }
      // Can message an investor who expressed interest in their startup
      if (targetRole === 'INV') {
        const r = await db.query(
          `SELECT 1 FROM investor_interests ii
           JOIN startups s ON s.id = ii.startup_id
           WHERE s.user_id = $1 AND ii.investor_id = $2`,
          [callerId, targetId]
        );
        if (r.rowCount > 0) return true;
      }
      return false;
    }

    case 'MTR': {
      if (targetRole === 'CRD') return true;
      // Can message STUs assigned to them
      if (targetRole === 'STU') {
        const r = await db.query(
          `SELECT 1 FROM mentor_assignments ma
           JOIN innovation_applications ia ON ia.id = ma.application_id
           WHERE ma.mentor_id = $1 AND ia.user_id = $2 AND ma.is_active = TRUE`,
          [callerId, targetId]
        );
        if (r.rowCount > 0) return true;
      }
      return false;
    }

    case 'ADV': {
      if (targetRole === 'CRD') return true;
      // Can message connected STUs
      if (targetRole === 'STU') {
        const r = await db.query(
          `SELECT 1 FROM advisor_connections ac
           JOIN startups s ON s.id = ac.startup_id
           WHERE ac.advisor_id = $1 AND s.user_id = $2 AND ac.status = 'accepted'`,
          [callerId, targetId]
        );
        if (r.rowCount > 0) return true;
      }
      return false;
    }

    case 'INV': {
      // Can message UIL, CRD
      if (targetRole === 'UIL' || targetRole === 'CRD') return true;
      // Can message any incubating startup founder (stage 4+)
      if (targetRole === 'STU') {
        const r = await db.query(
          `SELECT 1 FROM startups s WHERE s.user_id = $1 AND s.pipeline_stage >= 4`,
          [targetId]
        );
        if (r.rowCount > 0) return true;
      }
      return false;
    }

    case 'UIL':
      return ['CRD', 'VP'].includes(targetRole);

    case 'VP':
      return ['CRD', 'UIL', 'PRES'].includes(targetRole);

    case 'PRES':
      return ['CRD', 'VP'].includes(targetRole);

    default:
      return false;
  }
}

/**
 * Create or find an existing DM conversation between caller and target
 * POST /api/v1/chat/conversations
 */
exports.createOrFindConversation = async (req, res) => {
  try {
    const callerId = req.user.id;
    const callerRole = req.user.role;
    const { target_user_id } = req.body;

    if (!target_user_id) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'target_user_id is required.' }
      });
    }

    // Look up target user
    const targetResult = await db.query(
      'SELECT id, full_name, role FROM users WHERE id = $1',
      [target_user_id]
    );
    if (targetResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Target user not found.' }
      });
    }
    const target = targetResult.rows[0];

    const allowed = await canMessage(callerRole, callerId, target.id, target.role);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not allowed to message this user.' }
      });
    }

    // Check for existing 1-on-1 conversation
    const existing = await db.query(
      `SELECT c.id FROM conversations c
       JOIN conversation_participants cp1
         ON cp1.conversation_id = c.id AND cp1.user_id = $1
       JOIN conversation_participants cp2
         ON cp2.conversation_id = c.id AND cp2.user_id = $2
       WHERE (
         SELECT COUNT(*) FROM conversation_participants cp3
         WHERE cp3.conversation_id = c.id
       ) = 2
       LIMIT 1`,
      [callerId, target.id]
    );

    if (existing.rowCount > 0) {
      const conv = await fetchConversationById(existing.rows[0].id, callerId);
      return res.json({ success: true, data: conv });
    }

    // Create new conversation
    const newConv = await db.query(
      'INSERT INTO conversations (created_by) VALUES ($1) RETURNING id',
      [callerId]
    );
    const conversationId = newConv.rows[0].id;

    await db.query(
      'INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)',
      [conversationId, callerId, target.id]
    );

    const conv = await fetchConversationById(conversationId, callerId);
    return res.status(201).json({ success: true, data: conv });
  } catch (error) {
    console.error('createOrFindConversation error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create conversation.' }
    });
  }
};

/**
 * Mark conversation as read for the current user
 * PATCH /api/v1/chat/conversations/:id/read
 */
exports.markConversationRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id: conversationId } = req.params;

    const result = await db.query(
      `UPDATE conversation_participants
       SET last_read_at = NOW()
       WHERE conversation_id = $1 AND user_id = $2
       RETURNING *`,
      [conversationId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Conversation not found or you are not a participant.' }
      });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('markConversationRead error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to mark conversation as read.' }
    });
  }
};

/**
 * Get users eligible to start a conversation with
 * GET /api/v1/chat/eligible-users
 */
exports.getEligibleUsers = async (req, res) => {
  try {
    const callerId = req.user.id;
    const callerRole = req.user.role;
    const search = req.query.search ? `%${req.query.search}%` : null;

    let userIds = [];

    if (callerRole === 'CRD' || callerRole === 'SADMIN') {
      // All users except self
      const r = await db.query(
        `SELECT id, full_name, role FROM users
         WHERE id != $1 ${search ? 'AND full_name ILIKE $2' : ''}
         ORDER BY full_name LIMIT 50`,
        search ? [callerId, search] : [callerId]
      );
      return res.json({ success: true, data: r.rows });
    }

    switch (callerRole) {
      case 'STU': {
        // CRD users + assigned mentor + accepted advisors + investors who expressed interest
        const r = await db.query(
          `SELECT DISTINCT u.id, u.full_name, u.role FROM users u
           WHERE u.id != $1 AND (
             u.role = 'CRD'
             OR u.id IN (
               SELECT ma.mentor_id FROM mentor_assignments ma
               JOIN innovation_applications ia ON ia.id = ma.application_id
               WHERE ia.user_id = $1 AND ma.is_active = TRUE
             )
             OR u.id IN (
               SELECT ac.advisor_id FROM advisor_connections ac
               JOIN startups s ON s.id = ac.startup_id
               WHERE s.user_id = $1 AND ac.status = 'accepted'
             )
             OR u.id IN (
               SELECT ii.investor_id FROM investor_interests ii
               JOIN startups s ON s.id = ii.startup_id
               WHERE s.user_id = $1
             )
           ) ${search ? 'AND u.full_name ILIKE $2' : ''}
           ORDER BY u.full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      case 'MTR': {
        const r = await db.query(
          `SELECT DISTINCT u.id, u.full_name, u.role FROM users u
           WHERE u.id != $1 AND (
             u.role = 'CRD'
             OR u.id IN (
               SELECT ia.user_id FROM mentor_assignments ma
               JOIN innovation_applications ia ON ia.id = ma.application_id
               WHERE ma.mentor_id = $1 AND ma.is_active = TRUE
             )
           ) ${search ? 'AND u.full_name ILIKE $2' : ''}
           ORDER BY u.full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      case 'ADV': {
        const r = await db.query(
          `SELECT DISTINCT u.id, u.full_name, u.role FROM users u
           WHERE u.id != $1 AND (
             u.role = 'CRD'
             OR u.id IN (
               SELECT s.user_id FROM advisor_connections ac
               JOIN startups s ON s.id = ac.startup_id
               WHERE ac.advisor_id = $1 AND ac.status = 'accepted'
             )
           ) ${search ? 'AND u.full_name ILIKE $2' : ''}
           ORDER BY u.full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      case 'INV': {
        // UIL, CRD, and founders of startups seeking investment
        const r = await db.query(
          `SELECT DISTINCT u.id, u.full_name, u.role FROM users u
           WHERE u.id != $1 AND (
             u.role IN ('UIL', 'CRD')
             OR u.id IN (
               SELECT s.user_id FROM startups s
               WHERE s.pipeline_stage >= 4
             )
           ) ${search ? 'AND u.full_name ILIKE $2' : ''}
           ORDER BY u.full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      case 'UIL': {
        const r = await db.query(
          `SELECT id, full_name, role FROM users
           WHERE id != $1 AND role IN ('CRD', 'VP')
           ${search ? 'AND full_name ILIKE $2' : ''}
           ORDER BY full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      case 'VP': {
        const r = await db.query(
          `SELECT id, full_name, role FROM users
           WHERE id != $1 AND role IN ('CRD', 'UIL', 'PRES')
           ${search ? 'AND full_name ILIKE $2' : ''}
           ORDER BY full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      case 'PRES': {
        const r = await db.query(
          `SELECT id, full_name, role FROM users
           WHERE id != $1 AND role IN ('CRD', 'VP')
           ${search ? 'AND full_name ILIKE $2' : ''}
           ORDER BY full_name LIMIT 50`,
          search ? [callerId, search] : [callerId]
        );
        userIds = r.rows;
        break;
      }

      default:
        userIds = [];
    }

    res.json({ success: true, data: userIds });
  } catch (error) {
    console.error('getEligibleUsers error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch eligible users.' }
    });
  }
};

/**
 * Get total unread message count across all conversations
 * GET /api/v1/chat/unread-count
 */
exports.getUnreadCount = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await db.query(
      `SELECT COALESCE(SUM(
         (SELECT COUNT(*) FROM messages m
          WHERE m.conversation_id = cp.conversation_id
            AND m.sent_at > cp.last_read_at
            AND m.deleted_at IS NULL
            AND m.sender_id != $1)
       ), 0) AS total_unread
       FROM conversation_participants cp
       WHERE cp.user_id = $1`,
      [userId]
    );
    res.json({ success: true, data: { total_unread: parseInt(result.rows[0].total_unread) } });
  } catch (error) {
    console.error('getUnreadCount error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch unread count.' }
    });
  }
};

// Internal helper to fetch a single conversation with participants and last message
async function fetchConversationById(conversationId, viewerUserId) {
  const result = await db.query(
    `SELECT
       c.id,
       c.title,
       c.updated_at,
       cp_me.last_read_at,
       (SELECT COUNT(*)
        FROM messages m2
        WHERE m2.conversation_id = c.id
          AND m2.sent_at > cp_me.last_read_at
          AND m2.deleted_at IS NULL
          AND m2.sender_id != $2
       ) AS unread_count,
       (SELECT row_to_json(msg_data)
        FROM (
          SELECT m.body, m.sent_at, u2.full_name AS sender_name
          FROM messages m
          JOIN users u2 ON u2.id = m.sender_id
          WHERE m.conversation_id = c.id AND m.deleted_at IS NULL
          ORDER BY m.sent_at DESC LIMIT 1
        ) msg_data
       ) AS last_message,
       (SELECT json_agg(p_data)
        FROM (
          SELECT u3.id, u3.full_name AS name, u3.role
          FROM conversation_participants cp3
          JOIN users u3 ON u3.id = cp3.user_id
          WHERE cp3.conversation_id = c.id AND cp3.user_id != $2
        ) p_data
       ) AS other_participants
     FROM conversations c
     JOIN conversation_participants cp_me
       ON cp_me.conversation_id = c.id AND cp_me.user_id = $2
     WHERE c.id = $1`,
    [conversationId, viewerUserId]
  );
  return result.rows[0] || null;
}
