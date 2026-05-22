const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { registerValidator, loginValidator } = require('../utils/validators');
const authMiddleware = require('../middleware/authMiddleware');
const rateLimit = require('express-rate-limit');

// General auth rate limiter
const authLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later.'
    }
  }
});

// Stricter rate limiter for login/OTP (5 attempts per 15 min)
const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many login attempts. Please try again in 15 minutes.'
    }
  }
});

const passport = require('passport');

router.use(authLimiter);

// Standard Auth
router.post('/register', registerValidator, authController.register);
router.get('/verify-email/:token', authController.verifyEmail);
router.post('/resend-verification', authController.resendVerification);
router.post('/verify-otp', authController.verifyOTP);
router.post('/resend-otp', authController.resendOTP);
router.post('/login', strictLimiter, loginValidator, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/logout', authMiddleware, authController.logout);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.post('/change-password', authMiddleware, authController.changePassword);

const frontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:5173';

// Google Auth
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get('/google/callback', (req, res, next) => {
  passport.authenticate('google', { session: false }, (err, user, info) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      const errorCode =
        info?.code === 'INSTITUTIONAL_EMAIL_REQUIRED'
          ? 'institutional_email_required'
          : 'google_auth_failed';
      return res.redirect(`${frontendUrl()}/login?error=${errorCode}`);
    }
    req.user = user;
    return next();
  })(req, res, next);
}, authController.googleCallback);

module.exports = router;
