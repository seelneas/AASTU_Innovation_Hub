const db = require('../config/db');

/**
 * In-memory blacklist cache for fast lookups.
 * Entries auto-expire based on JWT expiry time.
 */
const blacklistCache = new Map();

// Clean expired entries from cache every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [jti, expiresAt] of blacklistCache.entries()) {
    if (expiresAt < now) {
      blacklistCache.delete(jti);
    }
  }
}, 10 * 60 * 1000);

/**
 * Add a JWT's JTI to the blacklist (called on logout).
 * @param {string} jti - The JWT ID to blacklist
 * @param {string} userId - The user's UUID
 * @param {Date} expiresAt - When the JWT naturally expires
 */
exports.blacklistToken = async (jti, userId, expiresAt) => {
  // Add to in-memory cache for fast lookups
  blacklistCache.set(jti, expiresAt.getTime());

  // Persist to DB for durability across restarts
  try {
    await db.query(
      'INSERT INTO token_blacklist (token_jti, user_id, expires_at) VALUES ($1, $2, $3) ON CONFLICT (token_jti) DO NOTHING',
      [jti, userId, expiresAt]
    );
  } catch (err) {
    console.error('Failed to persist token blacklist entry:', err.message);
    // In-memory cache still works as fallback
  }
};

/**
 * Check if a JWT's JTI is blacklisted.
 * @param {string} jti - The JWT ID to check
 * @returns {Promise<boolean>}
 */
exports.isTokenBlacklisted = async (jti) => {
  // Fast path: check in-memory cache first
  if (blacklistCache.has(jti)) {
    return true;
  }

  // Slow path: check DB
  try {
    const result = await db.query(
      'SELECT 1 FROM token_blacklist WHERE token_jti = $1 AND expires_at > NOW()',
      [jti]
    );
    if (result.rows.length > 0) {
      // Populate cache for subsequent requests
      blacklistCache.set(jti, Date.now() + 60 * 60 * 1000); // cache for 1h
      return true;
    }
  } catch (err) {
    console.error('Failed to check token blacklist:', err.message);
    // Fail open on DB error (in-memory cache is the primary check)
  }

  return false;
};

/**
 * Blacklist all active tokens for a user (e.g., on password change).
 * Since we can't enumerate all JTIs, this revokes refresh tokens
 * and the short-lived access tokens will expire naturally.
 * @param {string} userId
 */
exports.revokeAllUserTokens = async (userId) => {
  try {
    await db.query(
      'UPDATE refresh_tokens SET is_revoked = TRUE WHERE user_id = $1 AND is_revoked = FALSE',
      [userId]
    );
  } catch (err) {
    console.error('Failed to revoke user tokens:', err.message);
  }
};

/**
 * Clean up expired blacklist entries from DB (run periodically).
 */
exports.cleanupExpiredBlacklist = async () => {
  try {
    await db.query('DELETE FROM token_blacklist WHERE expires_at < NOW()');
  } catch (err) {
    console.error('Failed to cleanup blacklist:', err.message);
  }
};
