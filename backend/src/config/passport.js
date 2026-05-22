const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const db = require('./db');
const {
  isAllowedInstitutionalEmail,
  ALLOWED_EMAIL_MESSAGE,
} = require('../utils/emailPolicy');

function rejectInstitutionalEmail(done) {
  return done(null, false, {
    code: 'INSTITUTIONAL_EMAIL_REQUIRED',
    message: ALLOWED_EMAIL_MESSAGE,
  });
}

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL,
    proxy: true
  },
  async (accessToken, refreshToken, profile, done) => {
    const { id, displayName, emails, photos } = profile;
    const rawEmail = emails?.[0]?.value;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    const profile_picture = photos?.[0]?.value || null;

    if (!email) {
      return rejectInstitutionalEmail(done);
    }

    if (!isAllowedInstitutionalEmail(email)) {
      return rejectInstitutionalEmail(done);
    }

    try {
      // 1. Check if user already exists
      let user = await db.query('SELECT * FROM users WHERE google_id = $1 OR email = $2', [id, email]);

      if (user.rows.length > 0) {
        if (!isAllowedInstitutionalEmail(user.rows[0].email)) {
          return rejectInstitutionalEmail(done);
        }
        // If user exists but no google_id, update it
        if (!user.rows[0].google_id) {
          await db.query(
            'UPDATE users SET google_id = $1, profile_picture = $2, is_verified = true WHERE email = $3',
            [id, profile_picture, email]
          );
          user = await db.query('SELECT * FROM users WHERE email = $1', [email]);
        }
        return done(null, user.rows[0]);
      }

      // 2. If user doesn't exist, create a new one
      // Note: For Google OAuth, we don't have college or department yet.
      // We'll create the user and they can complete their profile later.
      const newUser = await db.query(
        `INSERT INTO users (full_name, email, google_id, profile_picture, role, is_verified) 
         VALUES ($1, $2, $3, $4, 'STU', true) 
         RETURNING *`,
        [displayName, email, id, profile_picture]
      );

      return done(null, newUser.rows[0]);
    } catch (err) {
      return done(err, null);
    }
  }
));

// No session usage since we use JWT
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
  done(null, id);
});

module.exports = passport;
