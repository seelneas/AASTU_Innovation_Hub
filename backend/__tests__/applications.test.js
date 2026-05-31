'use strict';

jest.mock('../src/services/emailService', () => ({
  sendVerificationOTP: jest.fn().mockResolvedValue({}),
  sendWelcomeEmail: jest.fn().mockResolvedValue({}),
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { makeToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');

let stuUser, stuToken, crdUser, crdToken, mtrUser, mtrToken;
let testWindowId, testAppId;

const appPayload = {
  full_name: 'App Student',
  university_name: 'AASTU',
  school_college: 'School of Electrical Engineering',
  department: 'Software Engineering',
  phone_number: '+251911000016',
  email_address: '_tc_app_stu@aastu.edu.et',
  submission_date: new Date().toISOString().split('T')[0],
  year_of_study: '4th',
  project_title: 'TC-016 Test Project',
  short_summary: 'A brief summary of the project innovation',
  background_justification: 'Background and justification for this research project',
  general_objective: 'To build and test an innovative system',
  specific_objectives: 'Objective 1: Design, Objective 2: Implement',
  application_area: 'Software Development',
  methodology: 'Agile development methodology with iterative sprints',
  expected_output: 'A working prototype ready for testing',
  timeline_workplan: 'Month 1: Design, Month 2: Build, Month 3: Test',
  budget_materials: '10000 ETB for equipment and supplies',
  confirmation_checked: true,
};

beforeAll(async () => {
  stuUser = await getOrCreateUser('_tc_app_stu@aastu.edu.et', 'STU', 'App Student');
  stuToken = makeToken(stuUser.id, 'STU', '_tc_app_stu@aastu.edu.et');

  crdUser = await getOrCreateUser('_tc_app_crd@aastu.edu.et', 'CRD', 'App Coordinator');
  crdToken = makeToken(crdUser.id, 'CRD', '_tc_app_crd@aastu.edu.et');

  mtrUser = await getOrCreateUser('_tc_app_mtr@aastu.edu.et', 'MTR', 'App Mentor');
  mtrToken = makeToken(mtrUser.id, 'MTR', '_tc_app_mtr@aastu.edu.et');

  // Open application window for TC-016
  const win = await db.query(
    `INSERT INTO application_windows (created_by, open_date, close_date, is_active)
     VALUES ($1, NOW() - INTERVAL '1 hour', NOW() + INTERVAL '7 days', true)
     RETURNING id`,
    [crdUser.id]
  );
  testWindowId = win.rows[0].id;
});

afterAll(async () => {
  if (testWindowId) await db.query('DELETE FROM application_windows WHERE id = $1', [testWindowId]);
  await db.query('DELETE FROM innovation_applications WHERE user_id = $1', [stuUser.id]);
  await db.query("DELETE FROM innovation_applications WHERE user_id IN (SELECT id FROM users WHERE email LIKE '_tc_app_%')");
  await deleteUser('_tc_app_stu@aastu.edu.et');
  await deleteUser('_tc_app_crd@aastu.edu.et');
  await deleteUser('_tc_app_mtr@aastu.edu.et');
  await deleteUser('_tc_app_stu2@aastu.edu.et');
  await deleteUser('_tc_app_stu3@aastu.edu.et');
  await deleteUser('_tc_app_stu4@aastu.edu.et');
});

// ─── TC-016 ──────────────────────────────────────────────────────────────────
test('TC-016: submit application within open window returns 201', async () => {
  const res = await request(app)
    .post('/api/v1/applications')
    .set('Authorization', `Bearer ${stuToken}`)
    .send(appPayload);
  expect(res.statusCode).toBe(201);
  expect(res.body.data).toHaveProperty('status', 'submitted');
  testAppId = res.body.data.id;
});

// ─── TC-017 ──────────────────────────────────────────────────────────────────
test('TC-017: submit application with no open window returns 400', async () => {
  // Close ALL active windows so no fallback can satisfy the check
  await db.query('UPDATE application_windows SET is_active = false WHERE is_active = true');

  const stu2 = await getOrCreateUser('_tc_app_stu2@aastu.edu.et', 'STU', 'App Student 2');
  const tok2 = makeToken(stu2.id, 'STU', '_tc_app_stu2@aastu.edu.et');

  const res = await request(app)
    .post('/api/v1/applications')
    .set('Authorization', `Bearer ${tok2}`)
    .send({ ...appPayload, email_address: '_tc_app_stu2@aastu.edu.et', project_title: 'No Window Project' });
  expect(res.statusCode).toBe(400);

  // Restore test window
  await db.query('UPDATE application_windows SET is_active = true WHERE id = $1', [testWindowId]);
  await deleteUser('_tc_app_stu2@aastu.edu.et');
});

// ─── TC-018 ──────────────────────────────────────────────────────────────────
test('TC-018: save application as draft returns 201 with status draft', async () => {
  const stu3 = await getOrCreateUser('_tc_app_stu3@aastu.edu.et', 'STU', 'Draft Student');
  const tok3 = makeToken(stu3.id, 'STU', '_tc_app_stu3@aastu.edu.et');

  const res = await request(app)
    .post('/api/v1/applications/draft')
    .set('Authorization', `Bearer ${tok3}`)
    .send({ project_title: 'My Draft Project' });
  expect(res.statusCode).toBe(201);
  expect(res.body.data.status).toBe('draft');
});

// ─── TC-019 ──────────────────────────────────────────────────────────────────
test('TC-019: innovator retrieves own draft returns 200 with correct draft', async () => {
  const stu4 = await getOrCreateUser('_tc_app_stu4@aastu.edu.et', 'STU', 'Draft Student 4');
  const tok4 = makeToken(stu4.id, 'STU', '_tc_app_stu4@aastu.edu.et');

  await request(app)
    .post('/api/v1/applications/draft')
    .set('Authorization', `Bearer ${tok4}`)
    .send({ project_title: 'Retrieve Draft Test' });

  const res = await request(app)
    .get('/api/v1/applications/draft')
    .set('Authorization', `Bearer ${tok4}`);
  expect(res.statusCode).toBe(200);
  expect(res.body.data.status).toBe('draft');
  expect(res.body.data.user_id).toBe(stu4.id);
});

// ─── TC-020 ──────────────────────────────────────────────────────────────────
test('TC-020: coordinator retrieves all applications returns 200', async () => {
  const res = await request(app)
    .get('/api/v1/applications')
    .set('Authorization', `Bearer ${crdToken}`);
  expect(res.statusCode).toBe(200);
  expect(Array.isArray(res.body.data)).toBe(true);
});

// ─── TC-021 ──────────────────────────────────────────────────────────────────
test('TC-021: STU cannot retrieve all applications — returns 403 AUTH_011', async () => {
  const res = await request(app)
    .get('/api/v1/applications')
    .set('Authorization', `Bearer ${stuToken}`);
  expect(res.statusCode).toBe(403);
  expect(res.body.error.code).toBe('AUTH_011');
});

// ─── TC-022 ──────────────────────────────────────────────────────────────────
test('TC-022: coordinator updates application status returns 200', async () => {
  if (!testAppId) return;
  const res = await request(app)
    .patch(`/api/v1/applications/${testAppId}/status`)
    .set('Authorization', `Bearer ${crdToken}`)
    .send({ status: 'under_review', feedback: 'Looking good' });
  expect(res.statusCode).toBe(200);
  expect(res.body.data.status).toBe('under_review');
});

// ─── TC-023 ──────────────────────────────────────────────────────────────────
test('TC-023: download application attachment returns 200 with binary or 404 if no file', async () => {
  if (!testAppId) return;
  const res = await request(app)
    .get(`/api/v1/applications/${testAppId}/download/gantt_chart`)
    .set('Authorization', `Bearer ${crdToken}`);
  expect([200, 404]).toContain(res.statusCode);
  if (res.statusCode === 200) {
    expect(res.headers['content-type']).toMatch(/application\//);
  }
});

// ─── TC-024 ──────────────────────────────────────────────────────────────────
test('TC-024: mentor views assigned applications returns 200', async () => {
  const res = await request(app)
    .get('/api/v1/applications')
    .set('Authorization', `Bearer ${mtrToken}`);
  expect(res.statusCode).toBe(200);
  expect(Array.isArray(res.body.data)).toBe(true);
});

// ─── TC-025 ──────────────────────────────────────────────────────────────────
test('TC-025: dashboard stats returned per role returns 200 with stats object', async () => {
  const res = await request(app)
    .get('/api/v1/applications/dashboard-stats')
    .set('Authorization', `Bearer ${stuToken}`);
  expect(res.statusCode).toBe(200);
  expect(res.body).toHaveProperty('data');
});
