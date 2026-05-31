'use strict';

const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const db = require('../../src/config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_key';

// Generate a valid access token for any role
function makeToken(userId, role, email) {
  const jti = crypto.randomUUID();
  const emailAddr = email || `${role.toLowerCase()}_test@aastu.edu.et`;
  return jwt.sign(
    { id: userId, user_id: userId, email: emailAddr, role, token_type: 'access', jti },
    JWT_SECRET,
    { expiresIn: 900 }
  );
}

// Generate an already-expired access token
function makeExpiredToken(userId, role) {
  const jti = crypto.randomUUID();
  return jwt.sign(
    { id: userId, user_id: userId, email: `${role.toLowerCase()}_exp@aastu.edu.et`, role, token_type: 'access', jti },
    JWT_SECRET,
    { expiresIn: 0 }
  );
}

// Upsert a test user and return { id, email, role }
async function getOrCreateUser(email, role, name = 'Test User') {
  const hash = await bcrypt.hash('Password123', 10);
  const res = await db.query(
    `INSERT INTO users (email, full_name, password_hash, role, is_verified, is_active)
     VALUES ($1, $2, $3, $4, true, true)
     ON CONFLICT (email) DO UPDATE
       SET role = EXCLUDED.role,
           password_hash = EXCLUDED.password_hash,
           is_verified = true,
           is_active = true,
           failed_login_attempts = 0,
           locked_until = NULL
     RETURNING id, email, role`,
    [email, name, hash, role]
  );
  return res.rows[0];
}

// Delete a user by email (cascades OTPs, tokens, etc.)
async function deleteUser(email) {
  await db.query('DELETE FROM users WHERE email = $1', [email]);
}

// Close the DB pool — call once in afterAll of the LAST test suite
async function closeDb() {
  await db.pool.end();
}

module.exports = { makeToken, makeExpiredToken, getOrCreateUser, deleteUser, closeDb, db };
