'use strict';

jest.mock('../src/services/emailService', () => ({
  sendVerificationOTP: jest.fn().mockResolvedValue({ channel: 'test' }),
  sendPasswordReset: jest.fn().mockResolvedValue({}),
  sendWelcomeEmail: jest.fn().mockResolvedValue({}),
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const { makeToken, makeExpiredToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');

const TEST_EMAIL = '_tc_auth@aastu.edu.et';
const TEST_EMAIL_2 = '_tc_auth2@aastu.edu.et';

afterAll(async () => {
  await deleteUser(TEST_EMAIL);
  await deleteUser(TEST_EMAIL_2);
  await db.query("DELETE FROM users WHERE email LIKE '_tc_auth%'");
});

// ─── TC-001 ──────────────────────────────────────────────────────────────────
test('TC-001: successful registration returns 201 and requires_verification', async () => {
  await deleteUser(TEST_EMAIL); // ensure clean slate
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ full_name: 'Auth Test', email: TEST_EMAIL, password: 'Password123!', phone: '+251911000001' });
  expect(res.statusCode).toBe(201);
  expect(res.body.success).toBe(true);
  expect(res.body.data.requires_verification).toBe(true);
});

// ─── TC-002 ──────────────────────────────────────────────────────────────────
test('TC-002: registration with non-institutional email returns 422 VALIDATION_ERROR', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ full_name: 'Auth Test', email: 'user@gmail.com', password: 'Password123!', phone: '+251911000002' });
  expect(res.statusCode).toBe(422);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
});

// ─── TC-003 ──────────────────────────────────────────────────────────────────
test('TC-003: registration with missing required fields returns 422 with details', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({});
  expect(res.statusCode).toBe(422);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
  expect(Array.isArray(res.body.error.details)).toBe(true);
  expect(res.body.error.details.length).toBeGreaterThan(0);
});

// ─── TC-004 ──────────────────────────────────────────────────────────────────
test('TC-004: duplicate email registration returns 400 AUTH_001', async () => {
  // TC-001 already created TEST_EMAIL — register again with same email
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ full_name: 'Auth Test', email: TEST_EMAIL, password: 'Password123!', phone: '+251911000003' });
  expect(res.statusCode).toBe(400);
  expect(res.body.error.code).toBe('AUTH_001');
});

// ─── TC-005 ──────────────────────────────────────────────────────────────────
test('TC-005: OTP verification with valid code returns 200 and sets is_verified', async () => {
  // Create a fresh unverified user
  await db.query("DELETE FROM users WHERE email = '_tc_otp_valid@aastu.edu.et'");
  const hash = await bcrypt.hash('Password123!', 10);
  const userRes = await db.query(
    `INSERT INTO users (email, full_name, password_hash, role, is_verified, is_active)
     VALUES ('_tc_otp_valid@aastu.edu.et', 'OTP Valid', $1, 'STU', false, true) RETURNING id`,
    [hash]
  );
  const userId = userRes.rows[0].id;

  const otp = '123456';
  const otpHash = await bcrypt.hash(otp, 10);
  const expires = new Date(Date.now() + 10 * 60 * 1000);
  await db.query(
    `INSERT INTO email_otps (user_id, otp_hash, purpose, expires_at) VALUES ($1, $2, 'email_verification', $3)`,
    [userId, otpHash, expires]
  );

  const res = await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ email: '_tc_otp_valid@aastu.edu.et', otp });
  expect(res.statusCode).toBe(200);

  const updated = await db.query('SELECT is_verified FROM users WHERE id = $1', [userId]);
  expect(updated.rows[0].is_verified).toBe(true);

  await db.query("DELETE FROM users WHERE email = '_tc_otp_valid@aastu.edu.et'");
});

// ─── TC-006 ──────────────────────────────────────────────────────────────────
test('TC-006: OTP verification with expired code returns 400 AUTH_005', async () => {
  await db.query("DELETE FROM users WHERE email = '_tc_otp_exp@aastu.edu.et'");
  const hash = await bcrypt.hash('Password123!', 10);
  const userRes = await db.query(
    `INSERT INTO users (email, full_name, password_hash, role, is_verified, is_active)
     VALUES ('_tc_otp_exp@aastu.edu.et', 'OTP Exp', $1, 'STU', false, true) RETURNING id`,
    [hash]
  );
  const userId = userRes.rows[0].id;

  const otp = '999999';
  const otpHash = await bcrypt.hash(otp, 10);
  const expired = new Date(Date.now() - 1000); // already expired
  await db.query(
    `INSERT INTO email_otps (user_id, otp_hash, purpose, expires_at) VALUES ($1, $2, 'email_verification', $3)`,
    [userId, otpHash, expired]
  );

  const res = await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ email: '_tc_otp_exp@aastu.edu.et', otp });
  expect(res.statusCode).toBe(400);
  expect(res.body.error.code).toBe('AUTH_005');

  await db.query("DELETE FROM users WHERE email = '_tc_otp_exp@aastu.edu.et'");
});

// ─── TC-007 ──────────────────────────────────────────────────────────────────
test('TC-007: OTP rate-limited after 5 attempts — returns 429 RATE_LIMIT and OTP invalidated', async () => {
  await db.query("DELETE FROM users WHERE email = '_tc_otp_rl@aastu.edu.et'");
  const hash = await bcrypt.hash('Password123!', 10);
  const userRes = await db.query(
    `INSERT INTO users (email, full_name, password_hash, role, is_verified, is_active)
     VALUES ('_tc_otp_rl@aastu.edu.et', 'OTP RL', $1, 'STU', false, true) RETURNING id`,
    [hash]
  );
  const userId = userRes.rows[0].id;

  const otp = '111111';
  const otpHash = await bcrypt.hash(otp, 10);
  const expires = new Date(Date.now() + 10 * 60 * 1000);
  const otpRes = await db.query(
    `INSERT INTO email_otps (user_id, otp_hash, purpose, expires_at, attempts)
     VALUES ($1, $2, 'email_verification', $3, 5) RETURNING id`,
    [userId, otpHash, expires]
  );
  const otpId = otpRes.rows[0].id;

  const res = await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ email: '_tc_otp_rl@aastu.edu.et', otp: '000000' });
  expect(res.statusCode).toBe(429);
  expect(res.body.error.code).toBe('RATE_LIMIT');

  const otpRow = await db.query('SELECT is_used FROM email_otps WHERE id = $1', [otpId]);
  expect(otpRow.rows[0].is_used).toBe(true);

  await db.query("DELETE FROM users WHERE email = '_tc_otp_rl@aastu.edu.et'");
});

// ─── TC-008 ──────────────────────────────────────────────────────────────────
test('TC-008: login with correct credentials returns 200 with tokens', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'innovator@aastu.edu.et', password: 'Password123' });
  expect(res.statusCode).toBe(200);
  expect(res.body.data).toHaveProperty('access_token');
  expect(res.body.data).toHaveProperty('refresh_token');
});

// ─── TC-009 ──────────────────────────────────────────────────────────────────
test('TC-009: login with wrong password returns 401 AUTH_001 and increments counter', async () => {
  // Use a dedicated user to avoid polluting the lockout state of shared users
  const user = await getOrCreateUser('_tc_wrongpw@aastu.edu.et', 'STU', 'Wrong PW');
  const before = await db.query('SELECT failed_login_attempts FROM users WHERE id = $1', [user.id]);

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: '_tc_wrongpw@aastu.edu.et', password: 'WrongPassword' });
  expect(res.statusCode).toBe(401);
  expect(res.body.error.code).toBe('AUTH_001');

  const after = await db.query('SELECT failed_login_attempts FROM users WHERE id = $1', [user.id]);
  expect(after.rows[0].failed_login_attempts).toBeGreaterThan(before.rows[0].failed_login_attempts);

  await deleteUser('_tc_wrongpw@aastu.edu.et');
});

// ─── TC-010 ──────────────────────────────────────────────────────────────────
test('TC-010: account locked after 5 failed logins — returns 401 AUTH_002 with locked_until', async () => {
  const user = await getOrCreateUser('_tc_lockout@aastu.edu.et', 'STU', 'Lockout Test');

  // Make 5 wrong-password attempts
  for (let i = 0; i < 5; i++) {
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: '_tc_lockout@aastu.edu.et', password: 'WRONG' });
  }

  // 6th attempt triggers AUTH_002
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: '_tc_lockout@aastu.edu.et', password: 'WRONG' });
  expect(res.statusCode).toBe(401);
  expect(res.body.error.code).toBe('AUTH_002');

  const row = await db.query('SELECT locked_until FROM users WHERE id = $1', [user.id]);
  expect(row.rows[0].locked_until).not.toBeNull();

  await deleteUser('_tc_lockout@aastu.edu.et');
});

// ─── TC-011 ──────────────────────────────────────────────────────────────────
test('TC-011: login while account is locked returns 401 with remaining minutes', async () => {
  const user = await getOrCreateUser('_tc_locked@aastu.edu.et', 'STU', 'Locked User');
  const lockUntil = new Date(Date.now() + 10 * 60 * 1000);
  await db.query('UPDATE users SET locked_until = $1, failed_login_attempts = 5 WHERE id = $2', [lockUntil, user.id]);

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: '_tc_locked@aastu.edu.et', password: 'Password123' });
  expect(res.statusCode).toBe(401);
  expect(res.body.error.code).toBe('AUTH_002');
  expect(res.body.error.message).toMatch(/\d+/); // contains remaining minutes

  await deleteUser('_tc_locked@aastu.edu.et');
});

// ─── TC-012 ──────────────────────────────────────────────────────────────────
test('TC-012: accessing protected route without token returns 401 AUTH_004', async () => {
  const res = await request(app).get('/api/v1/notifications');
  expect(res.statusCode).toBe(401);
  expect(res.body.error.code).toBe('AUTH_004');
});

// ─── TC-013 ──────────────────────────────────────────────────────────────────
test('TC-013: blacklisted token returns 401 AUTH_006', async () => {
  // Login to get a real token pair
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'innovator@aastu.edu.et', password: 'Password123' });
  const token = loginRes.body.data.access_token;
  const refreshToken = loginRes.body.data.refresh_token;

  // Logout — pass refresh_token in body so the handler doesn't crash
  await request(app)
    .post('/api/v1/auth/logout')
    .set('Authorization', `Bearer ${token}`)
    .send({ refresh_token: refreshToken });

  // Try to use the blacklisted token
  const res = await request(app)
    .get('/api/v1/notifications')
    .set('Authorization', `Bearer ${token}`);
  expect(res.statusCode).toBe(401);
  expect(res.body.error.code).toBe('AUTH_006');
});

// ─── TC-014 ──────────────────────────────────────────────────────────────────
test('TC-014: expired token returns 401 AUTH_005', async () => {
  const user = await getOrCreateUser('_tc_exp@aastu.edu.et', 'STU', 'Expired');
  const expired = makeExpiredToken(user.id, 'STU');

  const res = await request(app)
    .get('/api/v1/notifications')
    .set('Authorization', `Bearer ${expired}`);
  expect(res.statusCode).toBe(401);
  expect(res.body.error.code).toBe('AUTH_005');

  await deleteUser('_tc_exp@aastu.edu.et');
});

// ─── TC-015 ──────────────────────────────────────────────────────────────────
test('TC-015: STU token on CRD-only route returns 403 AUTH_011', async () => {
  const user = await getOrCreateUser('_tc_role@aastu.edu.et', 'STU', 'Role Test');
  const token = makeToken(user.id, 'STU', '_tc_role@aastu.edu.et');

  const res = await request(app)
    .get('/api/v1/applications')
    .set('Authorization', `Bearer ${token}`);
  expect(res.statusCode).toBe(403);
  expect(res.body.error.code).toBe('AUTH_011');

  await deleteUser('_tc_role@aastu.edu.et');
});
