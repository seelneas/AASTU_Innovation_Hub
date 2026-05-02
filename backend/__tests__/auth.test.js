const request = require('supertest');
const app = require('../src/app');

describe('Auth Module Integration Tests', () => {
  describe('Health Check', () => {
    it('should return 200 OK', async () => {
      const res = await request(app).get('/health');
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('status', 'OK');
    });
  });

  describe('Registration Validation', () => {
    it('should fail with missing fields', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({});
      expect(res.statusCode).toEqual(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
