'use strict';

jest.mock('../src/services/emailService', () => ({
  sendVerificationOTP: jest.fn().mockResolvedValue({}),
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { makeToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');

let stuUser, stuToken, uilUser, uilToken, vpUser, vpToken;
let winnerStartupId, nonWinnerStartupId, winnerAppId, nonWinnerAppId;
let largeGrantId;

beforeAll(async () => {
  stuUser = await getOrCreateUser('_tc_grt_stu@aastu.edu.et', 'STU', 'Grant Student');
  stuToken = makeToken(stuUser.id, 'STU', '_tc_grt_stu@aastu.edu.et');

  uilUser = await getOrCreateUser('_tc_grt_uil@aastu.edu.et', 'UIL', 'Grant UIL');
  uilToken = makeToken(uilUser.id, 'UIL', '_tc_grt_uil@aastu.edu.et');

  vpUser = await getOrCreateUser('_tc_grt_vp@aastu.edu.et', 'VP', 'Grant VP');
  vpToken = makeToken(vpUser.id, 'VP', '_tc_grt_vp@aastu.edu.et');

  const mtrUser = await getOrCreateUser('_tc_grt_mtr@aastu.edu.et', 'MTR', 'Grant Mentor');

  // Non-winner startup (stage 2)
  const nwApp = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, status)
     VALUES ($1, 'Non Winner App', 'approved') RETURNING id`,
    [stuUser.id]
  );
  nonWinnerAppId = nwApp.rows[0].id;
  const nwSt = await db.query(
    `INSERT INTO startups (name, founder_name, user_id, application_id, pipeline_stage, pipeline_status)
     VALUES ('NonWinner Startup', 'Grant Student', $1, $2, 2, 'prototyping') RETURNING id`,
    [stuUser.id, nonWinnerAppId]
  );
  nonWinnerStartupId = nwSt.rows[0].id;

  // Winner startup at incubation stage with all 3 docs approved
  const wApp = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, status)
     VALUES ($1, 'Winner App', 'approved') RETURNING id`,
    [stuUser.id]
  );
  winnerAppId = wApp.rows[0].id;
  const wSt = await db.query(
    `INSERT INTO startups (name, founder_name, user_id, application_id, pipeline_stage, pipeline_status, is_competition_winner)
     VALUES ('Winner Startup', 'Grant Student', $1, $2, 4, 'incubating', true) RETURNING id`,
    [stuUser.id, winnerAppId]
  );
  winnerStartupId = wSt.rows[0].id;

  // Insert 3 approved incubation docs (detailed_proposal, agreement_letter, budget_list)
  for (const docType of ['detailed_proposal', 'agreement_letter', 'budget_list']) {
    await db.query(
      `INSERT INTO incubation_documents (startup_id, doc_type, status, mentor_id)
       VALUES ($1, $2, 'approved', $3)
       ON CONFLICT (startup_id, doc_type) DO UPDATE SET status = 'approved'`,
      [winnerStartupId, docType, mtrUser.id]
    );
  }
});

afterAll(async () => {
  await db.query('DELETE FROM grant_requests WHERE startup_id IN ($1, $2)', [winnerStartupId, nonWinnerStartupId]);
  await db.query('DELETE FROM incubation_documents WHERE startup_id = $1', [winnerStartupId]);
  await db.query('DELETE FROM startups WHERE id IN ($1, $2)', [winnerStartupId, nonWinnerStartupId]);
  await db.query('DELETE FROM innovation_applications WHERE id IN ($1, $2)', [winnerAppId, nonWinnerAppId]);
  await deleteUser('_tc_grt_stu@aastu.edu.et');
  await deleteUser('_tc_grt_uil@aastu.edu.et');
  await deleteUser('_tc_grt_vp@aastu.edu.et');
  await deleteUser('_tc_grt_mtr@aastu.edu.et');
});

// ─── TC-034 ──────────────────────────────────────────────────────────────────
test('TC-034: grant request by non-winner startup returns 403 WINNERS_ONLY', async () => {
  const res = await request(app)
    .post(`/api/v1/grants/${nonWinnerStartupId}/request`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ amount: 50000, purpose: 'Buy equipment' });
  expect(res.statusCode).toBe(403);
  expect(res.body.error.code).toBe('WINNERS_ONLY');
});

// ─── TC-035 ──────────────────────────────────────────────────────────────────
test('TC-035: grant request without all 3 docs approved returns 400 DOCS_REQUIRED', async () => {
  await db.query(
    `UPDATE incubation_documents SET status = 'draft' WHERE startup_id = $1`,
    [winnerStartupId]
  );

  const res = await request(app)
    .post(`/api/v1/grants/${winnerStartupId}/request`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ amount: 50000, purpose: 'Equipment' });
  expect(res.statusCode).toBe(400);
  expect(res.body.error.code).toBe('DOCS_REQUIRED');

  await db.query(
    `UPDATE incubation_documents SET status = 'approved' WHERE startup_id = $1`,
    [winnerStartupId]
  );
});

// ─── TC-036 ──────────────────────────────────────────────────────────────────
test('TC-036: valid grant request ≤100k returns 201 with status pending_uil', async () => {
  const res = await request(app)
    .post(`/api/v1/grants/${winnerStartupId}/request`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ amount: 80000, purpose: 'Equipment purchase' });
  expect(res.statusCode).toBe(201);
  expect(res.body.data.status).toBe('pending_uil');
  // Clean up so TC-037 can run
  await db.query('DELETE FROM grant_requests WHERE id = $1', [res.body.data.id]);
});

// ─── TC-037 ──────────────────────────────────────────────────────────────────
test('TC-037: valid grant request >100k returns 201 with status pending_vp', async () => {
  const res = await request(app)
    .post(`/api/v1/grants/${winnerStartupId}/request`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ amount: 150000, purpose: 'Large equipment' });
  expect(res.statusCode).toBe(201);
  expect(res.body.data.status).toBe('pending_vp');
  largeGrantId = res.body.data.id;
});

// ─── TC-038 ──────────────────────────────────────────────────────────────────
test('TC-038: duplicate pending grant request returns 400 DUPLICATE_PENDING', async () => {
  const res = await request(app)
    .post(`/api/v1/grants/${winnerStartupId}/request`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ amount: 90000, purpose: 'Duplicate test' });
  expect(res.statusCode).toBe(400);
  expect(res.body.error.code).toBe('DUPLICATE_PENDING');
});

// ─── TC-039 ──────────────────────────────────────────────────────────────────
test('TC-039: UIL approves pending_uil grant — status becomes awaiting_evidence', async () => {
  const grantRes = await db.query(
    `INSERT INTO grant_requests (startup_id, amount, purpose, status, requested_by)
     VALUES ($1, 50000, 'UIL test', 'pending_uil', $2) RETURNING id`,
    [winnerStartupId, stuUser.id]
  );
  const grantId = grantRes.rows[0].id;

  const res = await request(app)
    .patch(`/api/v1/grants/${grantId}/approve`)
    .set('Authorization', `Bearer ${uilToken}`)
    .send({ status: 'approved', notes: 'Looks good' });
  expect(res.statusCode).toBe(200);
  expect(res.body.data.status).toBe('awaiting_evidence');

  const st = await db.query('SELECT grant_used FROM startups WHERE id = $1', [winnerStartupId]);
  expect(parseFloat(st.rows[0].grant_used)).toBeGreaterThan(0);

  await db.query('DELETE FROM grant_requests WHERE id = $1', [grantId]);
  await db.query('UPDATE startups SET grant_used = 0 WHERE id = $1', [winnerStartupId]);
});

// ─── TC-040 ──────────────────────────────────────────────────────────────────
test('TC-040: UIL attempts to approve pending_vp grant — returns 403', async () => {
  if (!largeGrantId) return;
  const res = await request(app)
    .patch(`/api/v1/grants/${largeGrantId}/approve`)
    .set('Authorization', `Bearer ${uilToken}`)
    .send({ status: 'approved', notes: 'UIL approving VP grant' });
  expect(res.statusCode).toBe(403);
});

// ─── TC-041 ──────────────────────────────────────────────────────────────────
test('TC-041: VP approves pending_vp grant — returns 200 with awaiting_evidence', async () => {
  if (!largeGrantId) return;
  const res = await request(app)
    .patch(`/api/v1/grants/${largeGrantId}/approve`)
    .set('Authorization', `Bearer ${vpToken}`)
    .send({ status: 'approved', notes: 'VP approval' });
  expect(res.statusCode).toBe(200);
  expect(res.body.data.status).toBe('awaiting_evidence');
});
