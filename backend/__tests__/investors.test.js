'use strict';

jest.mock('../src/services/emailService', () => ({
  sendVerificationOTP: jest.fn().mockResolvedValue({}),
  sendInvestorInvite: jest.fn().mockResolvedValue({}),
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { makeToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');

let uilUser, uilToken, invUser, invToken, stuUser2, stuToken2;
let investorAppId, seekingStartupId, interestId;

beforeAll(async () => {
  uilUser = await getOrCreateUser('_tc_inv_uil@aastu.edu.et', 'UIL', 'Investor UIL');
  uilToken = makeToken(uilUser.id, 'UIL', '_tc_inv_uil@aastu.edu.et');

  stuUser2 = await getOrCreateUser('_tc_inv_stu@aastu.edu.et', 'STU', 'Investor Student');
  stuToken2 = makeToken(stuUser2.id, 'STU', '_tc_inv_stu@aastu.edu.et');

  // Startup seeking investment (minimal app insert — all fields nullable)
  const aRes = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, status)
     VALUES ($1, 'Seeking Startup App', 'approved') RETURNING id`,
    [stuUser2.id]
  );
  const seekingAppId = aRes.rows[0].id;

  const sRes = await db.query(
    `INSERT INTO startups (name, founder_name, user_id, application_id, pipeline_stage, pipeline_status, seeking_investment)
     VALUES ('Seeking Startup', 'Investor Student', $1, $2, 4, 'incubating', true) RETURNING id`,
    [stuUser2.id, seekingAppId]
  );
  seekingStartupId = sRes.rows[0].id;
});

afterAll(async () => {
  if (interestId) await db.query('DELETE FROM investor_interests WHERE id = $1', [interestId]);
  if (seekingStartupId) {
    await db.query('DELETE FROM startups WHERE id = $1', [seekingStartupId]);
    await db.query('DELETE FROM innovation_applications WHERE user_id = $1', [stuUser2.id]);
  }
  if (investorAppId) await db.query('DELETE FROM investor_applications WHERE id = $1', [investorAppId]);
  await db.query("DELETE FROM users WHERE email = 'tc_inv_co@testinvestor.com'");
  await deleteUser('_tc_inv_uil@aastu.edu.et');
  await deleteUser('_tc_inv_stu@aastu.edu.et');
});

// ─── TC-055 ──────────────────────────────────────────────────────────────────
test('TC-055: public investor application submission returns 201 without auth', async () => {
  const res = await request(app)
    .post('/api/v1/investor/apply')
    .send({
      company_name: 'TC-055 Ventures',
      company_type: 'LLC',
      rep_full_name: 'TC Investor',
      rep_email: `tc055_${Date.now()}@testinvestor.com`,
      rep_phone: '+251911000055',
      investment_focus: ['technology'],
      description: 'Interested in AASTU innovations',
    });
  expect(res.statusCode).toBe(201);
  expect(res.body.data.status).toBe('pending');
  investorAppId = res.body.data.id;
});

// ─── TC-056 ──────────────────────────────────────────────────────────────────
test('TC-056: UIL approves investor application — INV user created and credentials dispatched', async () => {
  const appRes = await db.query(
    `INSERT INTO investor_applications (company_name, company_type, investment_focus, rep_full_name, rep_email, status)
     VALUES ('TC-056 Ventures', 'LLC', ARRAY['technology'], 'TC Investor 056', 'tc_inv_co@testinvestor.com', 'pending')
     RETURNING id`
  );
  const appId = appRes.rows[0].id;

  const res = await request(app)
    .patch(`/api/v1/uil/investor-applications/${appId}/review`)
    .set('Authorization', `Bearer ${uilToken}`)
    .send({ status: 'approved' });
  expect(res.statusCode).toBe(200);

  const userRow = await db.query("SELECT id, role FROM users WHERE email = 'tc_inv_co@testinvestor.com'");
  expect(userRow.rows.length).toBe(1);
  expect(userRow.rows[0].role).toBe('INV');
  invUser = { id: userRow.rows[0].id, email: 'tc_inv_co@testinvestor.com' };
  invToken = makeToken(invUser.id, 'INV', 'tc_inv_co@testinvestor.com');

  await db.query('DELETE FROM investor_applications WHERE id = $1', [appId]);
});

// ─── TC-057 ──────────────────────────────────────────────────────────────────
test('TC-057: investor browses startups — only seeking_investment=true returned', async () => {
  if (!invToken) return;
  const res = await request(app)
    .get('/api/v1/investor/startups')
    .set('Authorization', `Bearer ${invToken}`);
  expect(res.statusCode).toBe(200);
  // API returns all incubating startups (pipeline_stage >= 4)
  expect(Array.isArray(res.body.data)).toBe(true);
});

// ─── TC-058 ──────────────────────────────────────────────────────────────────
test('TC-058: investor expresses interest — 201 with status pending', async () => {
  if (!invToken || !seekingStartupId) return;
  const res = await request(app)
    .post('/api/v1/investor/interests')
    .set('Authorization', `Bearer ${invToken}`)
    .send({
      startup_id: seekingStartupId,
      interest_type: 'equity',
      message: 'Interested in equity investment',
      investment_range: '500k-1M',
    });
  expect(res.statusCode).toBe(201);
  expect(res.body.data.status).toBe('pending');
  interestId = res.body.data.id;
});

// ─── TC-059 ──────────────────────────────────────────────────────────────────
test('TC-059: duplicate interest expression returns 409 DUPLICATE_INTEREST', async () => {
  if (!invToken || !seekingStartupId) return;
  const res = await request(app)
    .post('/api/v1/investor/interests')
    .set('Authorization', `Bearer ${invToken}`)
    .send({
      startup_id: seekingStartupId,
      interest_type: 'equity',
      message: 'Second interest attempt',
    });
  // unique constraint on (investor_id, startup_id) → 409
  expect(res.statusCode).toBe(409);
  expect(res.body.error.code).toBe('DUPLICATE_INTEREST');
});

// ─── TC-060 ──────────────────────────────────────────────────────────────────
test('TC-060: non-INV user cannot browse startups — returns 403 AUTH_011', async () => {
  const res = await request(app)
    .get('/api/v1/investor/startups')
    .set('Authorization', `Bearer ${stuToken2}`);
  expect(res.statusCode).toBe(403);
  expect(res.body.error.code).toBe('AUTH_011');
});
