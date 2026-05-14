const jwt = require('jsonwebtoken');
const { isTokenBlacklisted } = require('../services/tokenBlacklist');

module.exports = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  // Allow token via query param as fallback for browser-direct requests (e.g. PDF iframes)
  let token;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.query.token) {
    token = req.query.token;
  } else {
    return res.status(401).json({
      success: false,
      error: { code: 'AUTH_004', message: 'Authentication required' }
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if token has been blacklisted (revoked on logout)
    if (decoded.jti) {
      const blacklisted = await isTokenBlacklisted(decoded.jti);
      if (blacklisted) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_006', message: 'Token has been revoked. Please login again.' }
        });
      }
    }

    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_005', message: 'Token has expired. Please refresh your session.' }
      });
    }
    return res.status(401).json({
      success: false,
      error: { code: 'AUTH_004', message: 'Invalid or malformed token' }
    });
  }
};
