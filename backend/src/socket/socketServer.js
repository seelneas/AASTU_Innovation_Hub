const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { isTokenBlacklisted } = require('../services/tokenBlacklist');
const db = require('../config/db');

let io;

const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176'
].filter(Boolean);

/**
 * Initialize Socket.io and attach to the HTTP server.
 */
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
          return callback(null, true);
        }
        return callback(new Error('CORS not allowed'), false);
      },
      credentials: true,
      methods: ['GET', 'POST']
    }
  });

  // JWT authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.jti) {
        const blacklisted = await isTokenBlacklisted(decoded.jti);
        if (blacklisted) {
          return next(new Error('Token has been revoked'));
        }
      }
      socket.data.user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user;

    // Join private room for targeted delivery
    socket.join(`user:${user.id}`);

    // Join all existing conversation rooms + push initial unread count
    try {
      const result = await db.query(
        'SELECT conversation_id FROM conversation_participants WHERE user_id = $1',
        [user.id]
      );
      result.rows.forEach(({ conversation_id }) => {
        socket.join(conversation_id);
      });

      // Push initial unread count so the badge is correct immediately on login
      const initialUnread = await getTotalUnread(user.id);
      socket.emit('chat:unread_update', { total_unread: initialUnread });
    } catch (err) {
      console.error('Socket: failed to join conversation rooms:', err.message);
    }

    // Handle sending a message
    socket.on('chat:send', async ({ conversationId, body }) => {
      if (!conversationId || !body || typeof body !== 'string') {
        socket.emit('chat:error', { code: 'VALIDATION_ERROR', message: 'conversationId and body are required.' });
        return;
      }
      const trimmed = body.trim();
      if (trimmed.length === 0 || trimmed.length > 4000) {
        socket.emit('chat:error', { code: 'VALIDATION_ERROR', message: 'Message must be 1–4000 characters.' });
        return;
      }

      try {
        // Verify sender is a participant
        const check = await db.query(
          'SELECT 1 FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
          [conversationId, user.id]
        );
        if (check.rowCount === 0) {
          socket.emit('chat:error', { code: 'FORBIDDEN', message: 'You are not a participant in this conversation.' });
          return;
        }

        // Insert message
        const msgResult = await db.query(
          `INSERT INTO messages (conversation_id, sender_id, body)
           VALUES ($1, $2, $3)
           RETURNING id, conversation_id, sender_id, body, sent_at`,
          [conversationId, user.id, trimmed]
        );
        const message = msgResult.rows[0];

        // Bump conversation updated_at
        await db.query(
          'UPDATE conversations SET updated_at = NOW() WHERE id = $1',
          [conversationId]
        );

        // Broadcast message to all participants in the room
        const payload = {
          id: message.id,
          conversation_id: message.conversation_id,
          sender_id: message.sender_id,
          sender_name: user.full_name || user.name || 'Unknown',
          body: message.body,
          sent_at: message.sent_at
        };
        io.to(conversationId).emit('chat:message', payload);

        // Check if any recipient socket is currently in the conversation room.
        // If so the message was delivered to an online user — tell the sender.
        const room = io.sockets.adapter.rooms.get(conversationId);
        if (room) {
          for (const socketId of room) {
            const s = io.sockets.sockets.get(socketId);
            if (s && s.data.user?.id !== user.id) {
              io.to(`user:${user.id}`).emit('chat:delivered', {
                message_id: message.id,
                conversation_id: conversationId
              });
              break;
            }
          }
        }

        // Emit unread update to all other participants
        const participants = await db.query(
          'SELECT user_id FROM conversation_participants WHERE conversation_id = $1 AND user_id != $2',
          [conversationId, user.id]
        );
        for (const { user_id } of participants.rows) {
          const unread = await getTotalUnread(user_id);
          io.to(`user:${user_id}`).emit('chat:unread_update', { total_unread: unread });
        }
      } catch (err) {
        console.error('Socket chat:send error:', err.message);
        socket.emit('chat:error', { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to send message.' });
      }
    });

    // Handle read receipts
    socket.on('chat:read', async ({ conversationId }) => {
      if (!conversationId) return;
      try {
        const now = new Date();
        await db.query(
          'UPDATE conversation_participants SET last_read_at = $3 WHERE conversation_id = $1 AND user_id = $2',
          [conversationId, user.id, now]
        );

        // Tell the other participants that this user has read their messages
        socket.to(conversationId).emit('chat:read_receipt', {
          conversation_id: conversationId,
          reader_id: user.id,
          read_at: now.toISOString()
        });

        const unread = await getTotalUnread(user.id);
        socket.emit('chat:unread_update', { total_unread: unread });
      } catch (err) {
        console.error('Socket chat:read error:', err.message);
      }
    });

    // Relay typing indicators (not persisted)
    socket.on('chat:typing', ({ conversationId, isTyping }) => {
      if (!conversationId) return;
      socket.to(conversationId).emit('chat:typing', {
        conversation_id: conversationId,
        user_id: user.id,
        is_typing: Boolean(isTyping)
      });
    });

    // Join a new conversation room after it's created
    socket.on('chat:join', (conversationId) => {
      if (conversationId) socket.join(conversationId);
    });
  });

  console.log('Socket.io initialized');
  return io;
}

async function getTotalUnread(userId) {
  try {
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
    return parseInt(result.rows[0].total_unread);
  } catch {
    return 0;
  }
}

function getIO() {
  if (!io) throw new Error('Socket.io not initialized. Call initSocket(httpServer) first.');
  return io;
}

module.exports = { initSocket, getIO };
