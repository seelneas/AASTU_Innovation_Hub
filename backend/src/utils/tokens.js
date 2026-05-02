const jwt = require('jsonwebtoken');
const crypto = require('crypto');

/**
 * Generate a JWT access token with a unique JTI for blacklist support.
 * @param {Object} user - User object with id, email, role
 * @returns {{ token: string, jti: string }} The signed JWT and its JTI
 */
exports.generateAccessToken = (user) => {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    { 
      id: user.id, 
      user_id: user.id, 
      email: user.email, 
      role: user.role, 
      token_type: 'access',
      jti
    },
    process.env.JWT_SECRET,
    { expiresIn: parseInt(process.env.ACCESS_TOKEN_EXPIRY) || 900 }
  );
  return { token, jti };
};

/**
 * Generate a cryptographically secure random refresh token string.
 * @returns {string} Random hex string
 */
exports.generateRefreshToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Generate a 6-digit OTP and its bcrypt hash.
 * @returns {{ otp: string, otpHash: string }}
 */
exports.generateOTP = async () => {
  const bcrypt = require('bcrypt');
  // Generate a 6-digit numeric OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
  const otpHash = await bcrypt.hash(otp, saltRounds);
  return { otp, otpHash };
};
