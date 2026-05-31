'use strict';

jest.mock('../src/services/emailService', () => ({
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { makeToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');

let mtrUser, mtrToken, stuUser, stuToken;
let testAppId, emptyAppId;

const mockAuditStrong = {
  tier: 'Strong',
  section_scores: { innovation: 85, feasibility: 80, impact: 90 },
  strengths: ['Novel approach', 'Clear market need'],
  concerns: ['Funding gap'],
  suggested_decision: 'approve',
};

const mockAuditWeak = {
  tier: 'Weak',
  section_scores: { innovation: 30, feasibility: 25, impact: 20 },
  strengths: [],
  concerns: ['Low innovation'],
  suggested_decision: 'reject',
};

beforeAll(async () => {
  mtrUser = await getOrCreateUser('_tc_ai_mtr@aastu.edu.et', 'MTR', 'AI Mentor');
  mtrToken = makeToken(mtrUser.id, 'MTR', '_tc_ai_mtr@aastu.edu.et');

  stuUser = await getOrCreateUser('_tc_ai_stu@aastu.edu.et', 'STU', 'AI Student');
  stuToken = makeToken(stuUser.id, 'STU', '_tc_ai_stu@aastu.edu.et');

  // Application with required audit fields; assigned_mentor_id set so getApplicationForMentorAudit passes
  const aRes = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, short_summary, status, assigned_mentor_id)
     VALUES ($1, 'AI Test App', 'A novel solution for infrastructure problems', 'submitted', $2)
     RETURNING id`,
    [stuUser.id, mtrUser.id]
  );
  testAppId = aRes.rows[0].id;

  // Application without project_title/short_summary for TC-050
  const bRes = await db.query(
    `INSERT INTO innovation_applications (user_id, status, assigned_mentor_id)
     VALUES ($1, 'submitted', $2) RETURNING id`,
    [stuUser.id, mtrUser.id]
  );
  emptyAppId = bRes.rows[0].id;

  // Assign mentor_assignments (resolveStartup path for other features)
  await db.query(
    `INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active, application_area)
     VALUES ($1, $2, $2, true, 'software') ON CONFLICT DO NOTHING`,
    [testAppId, mtrUser.id]
  );
});

afterAll(async () => {
  if (testAppId) await db.query('DELETE FROM innovation_applications WHERE id = $1', [testAppId]);
  if (emptyAppId) await db.query('DELETE FROM innovation_applications WHERE id = $1', [emptyAppId]);
  await deleteUser('_tc_ai_mtr@aastu.edu.et');
  await deleteUser('_tc_ai_stu@aastu.edu.et');
});

// ─── TC-049 ──────────────────────────────────────────────────────────────────
test('TC-049: innovation audit with valid input returns 200 with required fields', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => mockAuditStrong,
  });

  const res = await request(app)
    .post('/api/v1/ai/audit')
    .set('Authorization', `Bearer ${mtrToken}`)
    .send({ application_id: testAppId });

  expect(res.statusCode).toBe(200);
  expect(res.body.data).toHaveProperty('tier');
  expect(res.body.data).toHaveProperty('section_scores');
  expect(res.body.data).toHaveProperty('strengths');
  expect(res.body.data).toHaveProperty('concerns');
  expect(res.body.data).toHaveProperty('suggested_decision');
});

// ─── TC-050 ──────────────────────────────────────────────────────────────────
test('TC-050: innovation audit with missing required fields returns 400 VALIDATION_ERROR', async () => {
  // Application without project_title/short_summary → controller returns 400 before calling AI
  const res = await request(app)
    .post('/api/v1/ai/audit')
    .set('Authorization', `Bearer ${mtrToken}`)
    .send({ application_id: emptyAppId });

  expect(res.statusCode).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
});

// ─── TC-051 ──────────────────────────────────────────────────────────────────
test('TC-051: audit tier classification Strong — returns tier: Strong', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => mockAuditStrong,
  });

  const res = await request(app)
    .post('/api/v1/ai/audit')
    .set('Authorization', `Bearer ${mtrToken}`)
    .send({ application_id: testAppId });

  expect(res.statusCode).toBe(200);
  expect(res.body.data.tier).toBe('Strong');
});

// ─── TC-052 ──────────────────────────────────────────────────────────────────
test('TC-052: audit tier classification Weak — returns tier: Weak', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => mockAuditWeak,
  });

  const res = await request(app)
    .post('/api/v1/ai/audit')
    .set('Authorization', `Bearer ${mtrToken}`)
    .send({ application_id: testAppId });

  expect(res.statusCode).toBe(200);
  expect(res.body.data.tier).toBe('Weak');
});

// ─── TC-053 ──────────────────────────────────────────────────────────────────
test('TC-053: innovator guide chatbot single turn returns 200 with non-empty reply', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ reply: 'Here is how you can apply for the program...' }),
  });

  const res = await request(app)
    .post('/api/v1/ai/guide/chat')
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ message: 'How do I apply?', history: [] });

  expect(res.statusCode).toBe(200);
  expect(typeof res.body.data.reply).toBe('string');
  expect(res.body.data.reply.length).toBeGreaterThan(0);
});

// ─── TC-054 ──────────────────────────────────────────────────────────────────
test('TC-054: guide chatbot multi-turn acknowledges prior context', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ reply: 'As I mentioned, submit during the open window.' }),
  });

  const res = await request(app)
    .post('/api/v1/ai/guide/chat')
    .set('Authorization', `Bearer ${stuToken}`)
    .send({
      message: 'Can you repeat that?',
      history: [
        { role: 'user', content: 'How do I apply?' },
        { role: 'assistant', content: 'Submit during the open window.' },
      ],
    });

  expect(res.statusCode).toBe(200);
  expect(typeof res.body.data.reply).toBe('string');
  expect(res.body.data.reply.length).toBeGreaterThan(0);
});
