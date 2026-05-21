const { validationResult } = require('express-validator');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db = require('../config/db');
const { generateAccessToken, generateRefreshToken, generateOTP } = require('../utils/tokens');
const { blacklistToken } = require('../services/tokenBlacklist');
const emailService = require('../services/emailService');
const { validatePassword } = require('../utils/passwordPolicy');
const { createNotificationInternal } = require('./notificationController');

// Helper: store refresh token in DB
async function storeRefreshToken(userId, refreshToken, req) {
  const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address) VALUES ($1, $2, $3, $4, $5)',
    [userId, refreshTokenHash, expiresAt, req.headers['user-agent'] || 'unknown', req.ip]
  );
}

// Helper: build login response
function buildLoginResponse(accessTokenData, refreshToken, user) {
  return {
    success: true,
    message: 'Login successful',
    data: {
      access_token: accessTokenData.token,
      refresh_token: refreshToken,
      expires_in: parseInt(process.env.ACCESS_TOKEN_EXPIRY) || 900,
      token_type: 'Bearer',
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        is_verified: user.is_verified,
        must_change_password: user.must_change_password
      }
    }
  };
}


exports.register = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: errors.array().map(err => ({ field: err.path, message: err.msg }))
      }
    });
  }

  const { full_name, email, password, phone } = req.body;

  try {
    const existingUser = await db.query(
      'SELECT email FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      const conflict = existingUser.rows[0];
      if (conflict.email === email) {
        return res.status(400).json({
          success: false,
          error: { code: 'AUTH_001', message: 'Email already registered' }
        });
      }
    }

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const password_hash = await bcrypt.hash(password, saltRounds);

    const newUser = await db.query(
      `INSERT INTO users (full_name, email, password_hash, role, phone) 
       VALUES ($1, $2, $3, 'STU', $4) RETURNING id, email, full_name, role`,
      [full_name, email, password_hash, phone]
    );

    const user = newUser.rows[0];

    // Generate 6-digit OTP for email verification
    const { otp, otpHash } = await generateOTP();
    const otpExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await db.query(
      'INSERT INTO email_otps (user_id, otp_hash, purpose, expires_at) VALUES ($1, $2, $3, $4)',
      [user.id, otpHash, 'email_verification', otpExpiry]
    );

    try {
      const mailResult = await emailService.sendVerificationOTP(email, otp);
      const devOnly =
        mailResult?.channel === 'ethereal' && process.env.NODE_ENV !== 'production';

      if (devOnly) {
        console.warn(
          `[EMAIL] Registration for ${email}: no real email sent. Fix SMTP_PASS (Gmail App Password).` +
            (mailResult.previewUrl ? ` Preview: ${mailResult.previewUrl}` : '')
        );
      }

      res.status(201).json({
        success: true,
        message: devOnly
          ? 'Account created. Real email was not sent (SMTP login failed). Use the dev preview link or fix SMTP_PASS.'
          : 'Registration successful. Please check your email for the verification code.',
        data: {
          user_id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          requires_verification: true,
          ...(devOnly && {
            email_delivery: 'dev_preview_only',
            dev_preview_url: mailResult.previewUrl,
          }),
        },
      });
      return;
    } catch (mailErr) {
      console.error('Failed to send verification OTP:', mailErr.message);
      await db.query('DELETE FROM email_otps WHERE user_id = $1', [user.id]);
      await db.query('DELETE FROM users WHERE id = $1', [user.id]);
      return res.status(503).json({
        success: false,
        error: {
          code: 'EMAIL_SEND_FAILED',
          message:
            process.env.NODE_ENV === 'development'
              ? 'Could not send verification email. Check backend logs (SMTP or Ethereal preview URL). For Gmail, use an App Password in SMTP_PASS.'
              : 'Could not send verification email. Please try again later or contact support.',
        },
      });
    }

  } catch (err) {
    next(err);
  }
};

exports.verifyOTP = async (req, res, next) => {
  const { email, otp, purpose } = req.body;

  if (!email || !otp) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Email and OTP are required' }
    });
  }

  try {
    const userResult = await db.query('SELECT id, is_verified FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Invalid verification request' }
      });
    }

    const user = userResult.rows[0];
    const otpPurpose = purpose || 'email_verification';

    // Get the latest unused OTP for this user and purpose
    const otpResult = await db.query(
      `SELECT * FROM email_otps 
       WHERE user_id = $1 AND purpose = $2 AND is_used = FALSE 
       ORDER BY created_at DESC LIMIT 1`,
      [user.id, otpPurpose]
    );

    if (otpResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'No pending verification. Please request a new code.' }
      });
    }

    const otpRecord = otpResult.rows[0];

    // Check expiry
    if (new Date(otpRecord.expires_at) < new Date()) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_005', message: 'Verification code has expired. Please request a new one.' }
      });
    }

    // Rate limit: max 5 attempts per OTP
    if (otpRecord.attempts >= 5) {
      await db.query('UPDATE email_otps SET is_used = TRUE WHERE id = $1', [otpRecord.id]);
      return res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Too many attempts. Please request a new code.' }
      });
    }

    // Increment attempts
    await db.query('UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1', [otpRecord.id]);

    // Verify OTP
    const isMatch = await bcrypt.compare(otp, otpRecord.otp_hash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Invalid verification code' }
      });
    }

    // Mark OTP as used and verify user
    await db.query('BEGIN');
    await db.query('UPDATE email_otps SET is_used = TRUE WHERE id = $1', [otpRecord.id]);
    if (otpPurpose === 'email_verification') {
      await db.query('UPDATE users SET is_verified = TRUE WHERE id = $1', [user.id]);
    }
    await db.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Verification successful.'
    });

  } catch (err) {
    await db.query('ROLLBACK');
    next(err);
  }
};

exports.resendOTP = async (req, res, next) => {
  const { email, purpose } = req.body;
  const otpPurpose = purpose || 'email_verification';

  try {
    const userResult = await db.query('SELECT id, is_verified FROM users WHERE email = $1', [email]);

    // Security: don't reveal if user exists
    if (userResult.rows.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a new verification code has been sent.'
      });
    }

    const user = userResult.rows[0];

    if (otpPurpose === 'email_verification' && user.is_verified) {
      return res.status(200).json({
        success: true,
        message: 'Your account is already verified.'
      });
    }

    // Rate limit: max 1 OTP per 60 seconds
    const recentOtp = await db.query(
      `SELECT created_at FROM email_otps 
       WHERE user_id = $1 AND purpose = $2 AND created_at > NOW() - INTERVAL '60 seconds'
       LIMIT 1`,
      [user.id, otpPurpose]
    );

    if (recentOtp.rows.length > 0) {
      return res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Please wait 60 seconds before requesting a new code.' }
      });
    }

    // Invalidate old OTPs
    await db.query(
      'UPDATE email_otps SET is_used = TRUE WHERE user_id = $1 AND purpose = $2 AND is_used = FALSE',
      [user.id, otpPurpose]
    );

    // Generate new OTP
    const { otp, otpHash } = await generateOTP();
    const otpExpiry = new Date(Date.now() + 15 * 60 * 1000);

    await db.query(
      'INSERT INTO email_otps (user_id, otp_hash, purpose, expires_at) VALUES ($1, $2, $3, $4)',
      [user.id, otpHash, otpPurpose, otpExpiry]
    );

    await emailService.sendVerificationOTP(email, otp);

    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a new verification code has been sent.'
    });

  } catch (err) {
    next(err);
  }
};

exports.verifyEmail = async (req, res, next) => {
  const { token } = req.params;

  try {
    const result = await db.query(
      'SELECT * FROM email_verification_tokens WHERE token = $1',
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Invalid verification link' }
      });
    }

    const verificationToken = result.rows[0];

    if (verificationToken.is_used) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Verification link has already been used' }
      });
    }

    if (new Date(verificationToken.expires_at) < new Date()) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_005', message: 'Verification link has expired. Please request a new one.' }
      });
    }

    await db.query('BEGIN');
    await db.query(
      'UPDATE email_verification_tokens SET is_used = TRUE WHERE id = $1',
      [verificationToken.id]
    );
    await db.query(
      'UPDATE users SET is_verified = TRUE WHERE id = $1',
      [verificationToken.user_id]
    );
    await db.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Email verified successfully. You can now log in.'
    });

  } catch (err) {
    await db.query('ROLLBACK');
    next(err);
  }
};

exports.resendVerification = async (req, res, next) => {
  const { email } = req.body;

  try {
    const userResult = await db.query(
      'SELECT id, is_verified FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists and is not verified, a new verification link has been sent.'
      });
    }

    const user = userResult.rows[0];

    if (user.is_verified) {
      return res.status(200).json({
        success: true,
        message: 'Your account is already verified.'
      });
    }

    await db.query(
      'UPDATE email_verification_tokens SET is_used = TRUE WHERE user_id = $1 AND is_used = FALSE',
      [user.id]
    );

    const verificationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await db.query(
      'INSERT INTO email_verification_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, verificationToken, expiresAt]
    );

    await emailService.sendVerificationLink(email, verificationToken);

    res.status(200).json({
      success: true,
      message: 'If an account with that email exists and is not verified, a new verification link has been sent.'
    });

  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: errors.array().map(err => ({ field: err.path, message: err.msg }))
      }
    });
  }

  const { email, password } = req.body;

  try {
    const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_001', message: 'Invalid email or password' }
      });
    }

    const user = result.rows[0];

    // Google-only users can't login with password
    if (!user.password_hash) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_012', message: 'This account uses Google Sign-In. Please login with Google.' }
      });
    }

    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const minutesLeft = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      return res.status(401).json({
        success: false,
        error: { 
          code: 'AUTH_002', 
          message: `Account locked due to multiple failed attempts. Try again in ${minutesLeft} minutes.` 
        }
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      const failedAttempts = user.failed_login_attempts + 1;
      let lockedUntil = null;

      if (failedAttempts >= 5) {
        lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      }

      await db.query(
        'UPDATE users SET failed_login_attempts = $1, locked_until = $2 WHERE id = $3',
        [failedAttempts, lockedUntil, user.id]
      );

      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_001', message: 'Invalid email or password' }
      });
    }

    if (!user.is_verified) {
      return res.status(401).json({
        success: false,
        error: { 
          code: 'AUTH_003', 
          message: 'Please verify your email before logging in.' 
        }
      });
    }

    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_011', message: 'Your account has been deactivated. Contact administrator.' }
      });
    }

    const clientIp = req.ip;
    await db.query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = $1 WHERE id = $2',
      [clientIp, user.id]
    );

    const accessTokenData = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    await storeRefreshToken(user.id, refreshToken, req);

    res.status(200).json(buildLoginResponse(accessTokenData, refreshToken, user));

  } catch (err) {
    next(err);
  }
};

exports.refreshToken = async (req, res, next) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    return res.status(401).json({
      success: false,
      error: { code: 'AUTH_004', message: 'Refresh token is required' }
    });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(refresh_token).digest('hex');

    const result = await db.query(
      `SELECT rt.*, u.id as uid, u.email, u.full_name, u.role, u.is_active, u.is_verified, u.must_change_password 
       FROM refresh_tokens rt 
       JOIN users u ON rt.user_id = u.id 
       WHERE rt.token_hash = $1`,
      [tokenHash]
    );


    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Invalid refresh token' }
      });
    }

    const tokenData = result.rows[0];

    if (tokenData.is_revoked) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_006', message: 'Refresh token has been revoked. Please login again.' }
      });
    }

    if (new Date(tokenData.expires_at) < new Date()) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_005', message: 'Refresh token expired. Please login again.' }
      });
    }

    if (!tokenData.is_active || !tokenData.is_verified) {
      return res.status(401).json({
        success: false,
        error: { code: 'AUTH_011', message: 'User account is no longer active or verified.' }
      });
    }

    const accessTokenData = generateAccessToken({
      id: tokenData.user_id,
      email: tokenData.email,
      role: tokenData.role
    });

    res.status(200).json({
      success: true,
      data: {
        access_token: accessTokenData.token,
        expires_in: parseInt(process.env.ACCESS_TOKEN_EXPIRY) || 900,
        token_type: 'Bearer'
      }
    });

  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  const { refresh_token } = req.body;

  try {
    // 1. Blacklist the current access token (JWT revocation)
    if (req.user && req.user.jti) {
      const expiry = new Date(req.user.exp * 1000);
      await blacklistToken(req.user.jti, req.user.user_id, expiry);
    }

    // 2. Revoke refresh token if provided
    if (refresh_token) {
      const tokenHash = crypto.createHash('sha256').update(refresh_token).digest('hex');
      await db.query(
        'UPDATE refresh_tokens SET is_revoked = TRUE WHERE token_hash = $1',
        [tokenHash]
      );
    }

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });

  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  const { email } = req.body;

  try {
    const userResult = await db.query('SELECT id FROM users WHERE email = $1', [email]);

    if (userResult.rows.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.'
      });
    }

    const user = userResult.rows[0];

    await db.query(
      'UPDATE password_reset_tokens SET is_used = TRUE WHERE user_id = $1 AND is_used = FALSE',
      [user.id]
    );

    // Generate 6-digit OTP
    const resetOTP = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins for OTP

    await db.query(
      'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, resetOTP, expiresAt]
    );

    await emailService.sendPasswordResetOTP(email, resetOTP);

    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a password reset code has been sent.'
    });

  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  const { email, otp, new_password, confirm_password } = req.body;

  if (new_password !== confirm_password) {
    return res.status(400).json({
      success: false,
      error: { code: 'AUTH_008', message: 'Passwords do not match' }
    });
  }

  const pwCheck = validatePassword(new_password);
  if (!pwCheck.valid) {
    return res.status(422).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: pwCheck.message },
    });
  }

  try {
    // 1. Get user by email
    const userResult = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Invalid email or reset code' }
      });
    }
    const user = userResult.rows[0];

    // 2. Get latest unused token (OTP) for this user
    const tokenResult = await db.query(
      'SELECT * FROM password_reset_tokens WHERE user_id = $1 AND token = $2 AND is_used = FALSE ORDER BY created_at DESC LIMIT 1',
      [user.id, otp]
    );

    if (tokenResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_004', message: 'Invalid or expired reset link' }
      });
    }

    const resetToken = tokenResult.rows[0];

    if (resetToken.is_used || new Date(resetToken.expires_at) < new Date()) {
      return res.status(400).json({
        success: false,
        error: { code: 'AUTH_005', message: 'Reset link has expired or already been used' }
      });
    }

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    
    // 1. Get current user's password and history
    const userLookupResult = await db.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [resetToken.user_id]
    );
    const currentUser = userLookupResult.rows[0];

    const historyResult = await db.query(
      'SELECT password_hash FROM password_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5',
      [resetToken.user_id]
    );

    // 2. Check against current password
    if (currentUser.password_hash) {
      const isMatch = await bcrypt.compare(new_password, currentUser.password_hash);
      if (isMatch) {
        return res.status(400).json({
          success: false,
          error: { code: 'AUTH_013', message: 'You cannot use your current password. Please choose a new one.' }
        });
      }
    }

    // 3. Check against historical passwords
    for (const record of historyResult.rows) {
      const isHistoryMatch = await bcrypt.compare(new_password, record.password_hash);
      if (isHistoryMatch) {
        return res.status(400).json({
          success: false,
          error: { code: 'AUTH_013', message: 'You cannot use a password you have used recently. Please choose a different one.' }
        });
      }
    }

    const password_hash = await bcrypt.hash(new_password, saltRounds);

    await db.query('BEGIN');
    
    // 4. Save current password to history before updating
    if (currentUser.password_hash) {
      await db.query(
        'INSERT INTO password_history (user_id, password_hash) VALUES ($1, $2)',
        [resetToken.user_id, currentUser.password_hash]
      );
    }

    await db.query(
      'UPDATE users SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL WHERE id = $2',
      [password_hash, resetToken.user_id]
    );
    await db.query(
      'UPDATE password_reset_tokens SET is_used = TRUE WHERE id = $1',
      [resetToken.id]
    );
    await db.query(
      'UPDATE refresh_tokens SET is_revoked = TRUE WHERE user_id = $1',
      [resetToken.user_id]
    );
    await db.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now log in with your new password.'
    });

  } catch (err) {
    await db.query('ROLLBACK');
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  const { current_password, new_password, confirm_password } = req.body;

  if (!new_password || !confirm_password) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'New password and confirmation are required.' }
    });
  }

  if (new_password !== confirm_password) {
    return res.status(400).json({
      success: false,
      error: { code: 'AUTH_008', message: 'New passwords do not match' }
    });
  }

  const pwCheck = validatePassword(new_password);
  if (!pwCheck.valid) {
    return res.status(422).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: pwCheck.message },
    });
  }

  try {
    const userResult = await db.query(
      'SELECT password_hash, must_change_password, invited_by FROM users WHERE id = $1',
      [req.user.user_id]
    );
    if (!userResult.rows.length) {
      return res.status(404).json({
        success: false,
        error: { code: 'AUTH_007', message: 'User not found' }
      });
    }
    const user = userResult.rows[0];
    const hasPassword = Boolean(user.password_hash);
    const wasFirstLogin = user.must_change_password;

    if (hasPassword) {
      if (!current_password || typeof current_password !== 'string') {
        return res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Current password is required.' }
        });
      }

      const isMatch = await bcrypt.compare(current_password, user.password_hash);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          error: { code: 'AUTH_001', message: 'Current password is incorrect' }
        });
      }

      if (current_password === new_password) {
        return res.status(400).json({
          success: false,
          error: { code: 'AUTH_008', message: 'New password must be different from current password' }
        });
      }
    }

    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 10;
    const password_hash = await bcrypt.hash(new_password, saltRounds);

    await db.query('BEGIN');
    await db.query(
      'UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2',
      [password_hash, req.user.user_id]
    );

    await db.query(
      'UPDATE refresh_tokens SET is_revoked = TRUE WHERE user_id = $1',
      [req.user.user_id]
    );
    await db.query('COMMIT');

    if (wasFirstLogin && user.invited_by) {
      const staffResult = await db.query('SELECT full_name, role FROM users WHERE id = $1', [req.user.user_id]);
      if (staffResult.rows.length) {
        const { full_name, role } = staffResult.rows[0];
        await createNotificationInternal(
          user.invited_by, 'success',
          'Staff Account Activated',
          `${full_name} has set their password and is now active on the platform as ${role}.`,
          '/dashboard/coordinator?tab=staff'
        );
      }
    }

    res.status(200).json({
      success: true,
      message: hasPassword
        ? 'Password changed successfully. Please login again with your new password.'
        : 'Password set successfully. You can now sign in with email and password.'
    });

  } catch (err) {
    try {
      await db.query('ROLLBACK');
    } catch {
      /* ignore */
    }
    next(err);
  }
};

exports.googleCallback = async (req, res) => {
  const user = req.user;
  
  try {
    const accessTokenData = generateAccessToken(user);
    const refreshToken = generateRefreshToken();

    // Store refresh token in DB (fix: was missing before)
    const refreshTokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address) VALUES ($1, $2, $3, $4, $5)',
      [user.id, refreshTokenHash, expiresAt, req.headers['user-agent'] || 'google-oauth', req.ip]
    );

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    // Redirect to a dedicated callback handler page on frontend
    res.redirect(`${frontendUrl}/auth/callback?access_token=${accessTokenData.token}&refresh_token=${refreshToken}&role=${user.role}`);
  } catch (err) {
    console.error('Google Callback Error:', err);
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=google_auth_failed`);
  }
};
