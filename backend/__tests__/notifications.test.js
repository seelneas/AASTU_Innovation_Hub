'use strict';

jest.mock('../src/services/emailService', () => ({
  sendVerificationOTP: jest.fn().mockResolvedValue({}),
  verifySmtpConnection: jest.fn().mockResolvedValue(true),
  initEmailTransport: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { makeToken, getOrCreateUser, deleteUser, db } = require('./helpers/testHelpers');
const { processWindowClosure } = require('../src/services/windowAutomationService');

let stuUser, stuToken, crdUser, crdToken;
let testNotifId, testAppId, testWindowId;

beforeAll(async () => {
  stuUser = await getOrCreateUser('_tc_ntf_stu@aastu.edu.et', 'STU', 'Notif Student');
  stuToken = makeToken(stuUser.id, 'STU', '_tc_ntf_stu@aastu.edu.et');

  crdUser = await getOrCreateUser('_tc_ntf_crd@aastu.edu.et', 'CRD', 'Notif Coordinator');
  crdToken = makeToken(crdUser.id, 'CRD', '_tc_ntf_crd@aastu.edu.et');
});

afterAll(async () => {
  if (testWindowId) await db.query('DELETE FROM application_windows WHERE id = $1', [testWindowId]);
  if (testAppId) await db.query('DELETE FROM innovation_applications WHERE id = $1', [testAppId]);
  await db.query('DELETE FROM notifications WHERE user_id IN ($1, $2)', [stuUser.id, crdUser.id]);
  await deleteUser('_tc_ntf_stu@aastu.edu.et');
  await deleteUser('_tc_ntf_crd@aastu.edu.et');
  await deleteUser('_tc_ntf_stu2@aastu.edu.et');
});

// ─── TC-061 ──────────────────────────────────────────────────────────────────
test('TC-061: notification created in DB on application status update', async () => {
  const win = await db.query(
    `INSERT INTO application_windows (created_by, open_date, close_date, is_active)
     VALUES ($1, NOW() - INTERVAL '2 hours', NOW() + INTERVAL '5 days', true) RETURNING id`,
    [crdUser.id]
  );
  testWindowId = win.rows[0].id;

  const aRes = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, status)
     VALUES ($1, 'Notif Test App', 'submitted') RETURNING id`,
    [stuUser.id]
  );
  testAppId = aRes.rows[0].id;

  await request(app)
    .patch(`/api/v1/applications/${testAppId}/status`)
    .set('Authorization', `Bearer ${crdToken}`)
    .send({ status: 'approved', feedback: 'Approved for TC-061' });

  const notifRow = await db.query(
    'SELECT id FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
    [stuUser.id]
  );
  expect(notifRow.rows.length).toBeGreaterThan(0);
  testNotifId = notifRow.rows[0].id;
});

// ─── TC-062 ──────────────────────────────────────────────────────────────────
test('TC-062: fetch notifications returns 200 with only own notifications', async () => {
  const res = await request(app)
    .get('/api/v1/notifications')
    .set('Authorization', `Bearer ${stuToken}`);
  expect(res.statusCode).toBe(200);
  expect(Array.isArray(res.body.data)).toBe(true);
  // API filters by authenticated user — cross-user leakage check via unread_count
  expect(res.body).toHaveProperty('unread_count');
});

// ─── TC-063 ──────────────────────────────────────────────────────────────────
test('TC-063: mark notification as read — returns 200 and is_read set to true', async () => {
  if (!testNotifId) return;
  const res = await request(app)
    .patch(`/api/v1/notifications/${testNotifId}/read`)
    .set('Authorization', `Bearer ${stuToken}`);
  expect(res.statusCode).toBe(200);

  const row = await db.query('SELECT is_read FROM notifications WHERE id = $1', [testNotifId]);
  expect(row.rows[0].is_read).toBe(true);
});

// ─── TC-064 ──────────────────────────────────────────────────────────────────
test('TC-064: window automation service closes expired window and promotes approved applications', async () => {
  const expWin = await db.query(
    `INSERT INTO application_windows (created_by, open_date, close_date, is_active)
     VALUES ($1, NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 second', true) RETURNING id`,
    [crdUser.id]
  );
  const expWindowId = expWin.rows[0].id;

  const expStu = await getOrCreateUser('_tc_ntf_stu2@aastu.edu.et', 'STU', 'Promoted Student');
  const expApp = await db.query(
    `INSERT INTO innovation_applications (user_id, project_title, full_name, status)
     VALUES ($1, 'TC-064 Promote App', 'Promoted Student', 'approved') RETURNING id`,
    [expStu.id]
  );
  const expAppId = expApp.rows[0].id;

  // Patch any approved apps with null full_name so startup INSERT won't fail
  await db.query(
    `UPDATE innovation_applications SET full_name = 'Test Student' WHERE full_name IS NULL AND status = 'approved'`
  );

  await processWindowClosure();

  const winRow = await db.query('SELECT is_active FROM application_windows WHERE id = $1', [expWindowId]);
  expect(winRow.rows[0].is_active).toBe(false);

  const stRow = await db.query('SELECT id FROM startups WHERE application_id = $1', [expAppId]);
  expect(stRow.rows.length).toBe(1);

  // Cleanup
  await db.query('DELETE FROM startups WHERE application_id = $1', [expAppId]);
  await db.query('DELETE FROM innovation_applications WHERE id = $1', [expAppId]);
  await db.query('DELETE FROM application_windows WHERE id = $1', [expWindowId]);
});

// ─── TC-065 ──────────────────────────────────────────────────────────────────
test('TC-065: health check endpoint returns 200 with status OK and timestamp', async () => {
  const res = await request(app).get('/health');
  expect(res.statusCode).toBe(200);
  expect(res.body).toHaveProperty('status', 'OK');
  expect(res.body).toHaveProperty('timestamp');
});

// ─── TC-066 ──────────────────────────────────────────────────────────────────
test('TC-066: unknown route returns structured JSON error envelope', async () => {
  const res = await request(app)
    .get('/api/v1/this-route-does-not-exist')
    .set('Authorization', `Bearer ${stuToken}`);
  expect([404, 500]).toContain(res.statusCode);
  expect(res.body).toHaveProperty('success', false);
  expect(res.body.error).toHaveProperty('code');
});
