import request from 'supertest';
import app from '../index.js';

describe('Payment Service', () => {
  // Reset faults before each test
  beforeEach(async () => {
    await request(app)
      .post('/api/v1/admin/faults')
      .send({ latencyMs: 0, errorRatePct: 0 });
  });

  describe('Health Check', () => {
    it('should return healthy status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('faultInjection');
    });

    it('should include fault injection status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.faultInjection).toHaveProperty('latencyMs');
      expect(response.body.faultInjection).toHaveProperty('errorRatePct');
    });
  });

  describe('Metrics Endpoint', () => {
    it('should return Prometheus metrics', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect(200);

      expect(response.text).toContain('# HELP');
      expect(response.text).toContain('# TYPE');
      expect(response.headers['content-type']).toContain('text/plain');
    });

    it('should include payment-specific metrics', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect(200);

      expect(response.text).toContain('payment_authorization_total');
      expect(response.text).toContain('payment_authorization_duration_seconds');
      expect(response.text).toContain('payment_amount');
      expect(response.text).toContain('fault_injection_active');
    });
  });

  describe('Payment Authorization', () => {
    it('should authorize payment with valid data', async () => {
      const response = await request(app)
        .post('/api/v1/payments/authorize')
        .send({
          cartId: 'test-cart',
          amount: 99.99,
          currency: 'USD'
        })
        .expect(200);

      expect(response.body).toHaveProperty('authId');
      expect(response.body).toHaveProperty('status', 'APPROVED');
      expect(response.body).toHaveProperty('amount', 99.99);
      expect(response.body).toHaveProperty('currency', 'USD');
      expect(response.body).toHaveProperty('timestamp');
    });

    it('should use default values for missing fields', async () => {
      const response = await request(app)
        .post('/api/v1/payments/authorize')
        .send({})
        .expect(200);

      expect(response.body).toHaveProperty('authId');
      expect(response.body).toHaveProperty('status', 'APPROVED');
      expect(response.body).toHaveProperty('amount', 0);
    });

    it('should generate unique auth IDs', async () => {
      const response1 = await request(app)
        .post('/api/v1/payments/authorize')
        .send({ amount: 50 });

      const response2 = await request(app)
        .post('/api/v1/payments/authorize')
        .send({ amount: 50 });

      expect(response1.body.authId).not.toBe(response2.body.authId);
    });
  });

  describe('Fault Injection', () => {
    it('should inject latency', async () => {
      // Set 1 second latency
      await request(app)
        .post('/api/v1/admin/faults')
        .send({ latencyMs: 1000, errorRatePct: 0 })
        .expect(200);

      const start = Date.now();
      await request(app)
        .post('/api/v1/payments/authorize')
        .send({ amount: 50 });
      const duration = Date.now() - start;

      expect(duration).toBeGreaterThanOrEqual(1000);
    });

    it('should inject errors', async () => {
      // Set 100% error rate
      await request(app)
        .post('/api/v1/admin/faults')
        .send({ latencyMs: 0, errorRatePct: 100 })
        .expect(200);

      const response = await request(app)
        .post('/api/v1/payments/authorize')
        .send({ amount: 50 })
        .expect(502);

      expect(response.body).toHaveProperty('error', 'GATEWAY_ERROR');
    });

    it('should clear faults', async () => {
      // Set faults
      await request(app)
        .post('/api/v1/admin/faults')
        .send({ latencyMs: 1000, errorRatePct: 50 });

      // Clear faults
      await request(app)
        .post('/api/v1/admin/faults')
        .send({ latencyMs: 0, errorRatePct: 0 })
        .expect(200);

      // Should work normally now
      const response = await request(app)
        .post('/api/v1/payments/authorize')
        .send({ amount: 50 })
        .expect(200);

      expect(response.body.status).toBe('APPROVED');
    });

    it('should get current fault configuration', async () => {
      // Set faults
      await request(app)
        .post('/api/v1/admin/faults')
        .send({ latencyMs: 500, errorRatePct: 25 });

      // Get faults
      const response = await request(app)
        .get('/api/v1/admin/faults')
        .expect(200);

      expect(response.body.fault).toHaveProperty('latencyMs', 500);
      expect(response.body.fault).toHaveProperty('errorRatePct', 25);
      expect(response.body.active).toHaveProperty('latency', true);
      expect(response.body.active).toHaveProperty('error', true);
    });
  });

  describe('Correlation ID', () => {
    it('should generate correlation ID if not provided', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers).toHaveProperty('x-correlation-id');
    });

    it('should use provided correlation ID', async () => {
      const correlationId = 'test-payment-123';
      const response = await request(app)
        .post('/api/v1/payments/authorize')
        .set('x-correlation-id', correlationId)
        .send({ amount: 50 })
        .expect(200);

      expect(response.headers['x-correlation-id']).toBe(correlationId);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid JSON', async () => {
      const response = await request(app)
        .post('/api/v1/payments/authorize')
        .set('Content-Type', 'application/json')
        .send('invalid json')
        .expect(400);
    });
  });
});

// Made with Bob
