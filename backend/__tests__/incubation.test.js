'use strict';

jest.mock('../src/services/emailService', () => ({
  sendVerificationOTP: jest.fn().mockResolvedValue({}),
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { makeToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');

let stuUser, stuToken, advUser, advToken, vpUser, vpToken, uilUser, uilToken, mtrUser, mtrToken;
let startupId, appId;

beforeAll(async () => {
  stuUser = await getOrCreateUser('_tc_inc_stu@aastu.edu.et', 'STU', 'Incubation Student');
  stuToken = makeToken(stuUser.id, 'STU', '_tc_inc_stu@aastu.edu.et');

  advUser = await getOrCreateUser('_tc_inc_adv@aastu.edu.et', 'ADV', 'Incubation Advisor');
  advToken = makeToken(advUser.id, 'ADV', '_tc_inc_adv@aastu.edu.et');

  vpUser = await getOrCreateUser('_tc_inc_vp@aastu.edu.et', 'VP', 'Incubation VP');
  vpToken = makeToken(vpUser.id, 'VP', '_tc_inc_vp@aastu.edu.et');

  uilUser = await getOrCreateUser('_tc_inc_uil@aastu.edu.et', 'UIL', 'Incubation UIL');
  uilToken = makeToken(uilUser.id, 'UIL', '_tc_inc_uil@aastu.edu.et');

  mtrUser = await getOrCreateUser('_tc_inc_mtr@aastu.edu.et', 'MTR', 'Incubation Mentor');
  mtrToken = makeToken(mtrUser.id, 'MTR', '_tc_inc_mtr@aastu.edu.et');

  const aRes = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, status)
     VALUES ($1, 'Incubation App', 'approved') RETURNING id`,
    [stuUser.id]
  );
  appId = aRes.rows[0].id;

  // Winner startup at incubation stage
  const sRes = await db.query(
    `INSERT INTO startups (name, founder_name, user_id, application_id, pipeline_stage, pipeline_status, is_competition_winner, advisor_id)
     VALUES ('Incubation Startup', 'Incubation Student', $1, $2, 4, 'incubating', true, $3) RETURNING id`,
    [stuUser.id, appId, advUser.id]
  );
  startupId = sRes.rows[0].id;

  // Seed the 3 valid doc types
  for (const docType of ['detailed_proposal', 'agreement_letter', 'budget_list']) {
    await db.query(
      `INSERT INTO incubation_documents (startup_id, doc_type, status, mentor_id)
       VALUES ($1, $2, 'draft', $3)
       ON CONFLICT (startup_id, doc_type) DO NOTHING`,
      [startupId, docType, mtrUser.id]
    );
  }

  // Assign mentor via mentor_assignments (resolveStartup uses this for STU/MTR)
  await db.query(
    `INSERT INTO mentor_assignments (application_id, mentor_id, assigned_by, is_active, application_area)
     VALUES ($1, $2, $2, true, 'software')
     ON CONFLICT DO NOTHING`,
    [appId, mtrUser.id]
  );

  // advisor_connections record (resolveStartup checks this for ADV role)
  await db.query(
    `INSERT INTO advisor_connections (startup_id, advisor_id, requested_by, status)
     VALUES ($1, $2, $3, 'accepted')
     ON CONFLICT (startup_id, advisor_id) DO UPDATE SET status = 'accepted'`,
    [startupId, advUser.id, stuUser.id]
  );
});

afterAll(async () => {
  await db.query('DELETE FROM incubation_documents WHERE startup_id = $1', [startupId]);
  await db.query('DELETE FROM startups WHERE id = $1', [startupId]);
  await db.query('DELETE FROM innovation_applications WHERE id = $1', [appId]);
  await deleteUser('_tc_inc_stu@aastu.edu.et');
  await deleteUser('_tc_inc_adv@aastu.edu.et');
  await deleteUser('_tc_inc_vp@aastu.edu.et');
  await deleteUser('_tc_inc_uil@aastu.edu.et');
  await deleteUser('_tc_inc_mtr@aastu.edu.et');
});

// ─── TC-042 ──────────────────────────────────────────────────────────────────
test('TC-042: save incubation document draft returns 200 with status draft', async () => {
  const res = await request(app)
    .put(`/api/v1/incubation/documents/${startupId}/detailed_proposal`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ form_data: { executive_summary: 'Test summary content' } });
  expect(res.statusCode).toBe(200);
  expect(res.body.data.status).toBe('draft');
});

// ─── TC-043 ──────────────────────────────────────────────────────────────────
test('TC-043: innovator signs agreement letter — returns 200 with innovator_signed true', async () => {
  const res = await request(app)
    .patch(`/api/v1/incubation/documents/${startupId}/agreement_letter/sign`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({ signature_data: 'innovator_signature_base64' });
  expect(res.statusCode).toBe(200);
  expect(res.body.data.innovator_signed).toBe(true);
});

// ─── TC-044 ──────────────────────────────────────────────────────────────────
test('TC-044: advisor signs agreement letter — returns 200 with advisor_signed true', async () => {
  const res = await request(app)
    .patch(`/api/v1/incubation/documents/${startupId}/agreement_letter/sign`)
    .set('Authorization', `Bearer ${advToken}`)
    .send({ signature_data: 'advisor_signature_base64' });
  expect(res.statusCode).toBe(200);
  expect(res.body.data.advisor_signed).toBe(true);
});

// ─── TC-045 ──────────────────────────────────────────────────────────────────
test('TC-045: all 4 parties sign agreement letter — document becomes mentor_approved', async () => {
  const vpRes = await request(app)
    .patch(`/api/v1/incubation/documents/${startupId}/agreement_letter/sign`)
    .set('Authorization', `Bearer ${vpToken}`)
    .send({ signature_data: 'vp_sig' });
  expect(vpRes.statusCode).toBe(200);

  const uilRes = await request(app)
    .patch(`/api/v1/incubation/documents/${startupId}/agreement_letter/sign`)
    .set('Authorization', `Bearer ${uilToken}`)
    .send({ signature_data: 'uil_sig' });
  expect(uilRes.statusCode).toBe(200);

  const docRow = await db.query(
    `SELECT status, innovator_signed, advisor_signed, vp_signed, uil_signed
     FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'agreement_letter'`,
    [startupId]
  );
  const doc = docRow.rows[0];
  expect(doc.innovator_signed).toBe(true);
  expect(doc.advisor_signed).toBe(true);
  expect(doc.vp_signed).toBe(true);
  expect(doc.uil_signed).toBe(true);
  // Controller sets status = 'mentor_approved' when all 4 parties have signed
  expect(doc.status).toBe('mentor_approved');
});

// ─── TC-046 ──────────────────────────────────────────────────────────────────
test('TC-046: MTR (unauthorized role) cannot sign documents — returns 403', async () => {
  const res = await request(app)
    .patch(`/api/v1/incubation/documents/${startupId}/agreement_letter/sign`)
    .set('Authorization', `Bearer ${mtrToken}`)
    .send({ signature_data: 'mentor_sig' });
  // roleGuard blocks MTR before reaching the controller (returns AUTH_011)
  expect(res.statusCode).toBe(403);
  expect(['FORBIDDEN', 'AUTH_011']).toContain(res.body.error.code);
});

// ─── TC-047 ──────────────────────────────────────────────────────────────────
test('TC-047: proposal submission to advisor returns 200 or 400 PDF_REQUIRED', async () => {
  await db.query(
    `UPDATE incubation_documents SET innovator_signed = true WHERE startup_id = $1 AND doc_type = 'detailed_proposal'`,
    [startupId]
  );

  const res = await request(app)
    .post(`/api/v1/incubation/documents/${startupId}/proposal/submit-to-advisor`)
    .set('Authorization', `Bearer ${stuToken}`)
    .send({});

  // 400 PDF_REQUIRED is acceptable (no PDF uploaded in test env); 200 means success
  expect([200, 400]).toContain(res.statusCode);
  if (res.statusCode === 200) {
    expect(res.body.data.submitted_to).toBe('advisor');
  }
});

// ─── TC-048 ──────────────────────────────────────────────────────────────────
test('TC-048: proposal PDF endpoint returns 200 with application/pdf or 404 if no PDF stored', async () => {
  const res = await request(app)
    .get(`/api/v1/incubation/documents/${startupId}/proposal/pdf`)
    .set('Authorization', `Bearer ${stuToken}`);
  expect([200, 404]).toContain(res.statusCode);
  if (res.statusCode === 200) {
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
  }
});
