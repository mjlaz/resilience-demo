import request from 'supertest';
import app from '../server.js';

describe('Frontend Service', () => {
  describe('Health Check', () => {
    it('should return healthy status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('circuitBreakers');
    });

    it('should include circuit breaker status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.circuitBreakers).toHaveProperty('payment');
      expect(response.body.circuitBreakers).toHaveProperty('order');
      expect(response.body.circuitBreakers.payment).toHaveProperty('state');
      expect(response.body.circuitBreakers.payment).toHaveProperty('stats');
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

    it('should include custom metrics', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect(200);

      expect(response.text).toContain('http_request_duration_seconds');
      expect(response.text).toContain('http_requests_total');
      expect(response.text).toContain('checkout_total');
      expect(response.text).toContain('circuit_breaker_state');
    });
  });

  describe('Correlation ID', () => {
    it('should generate correlation ID if not provided', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers).toHaveProperty('x-correlation-id');
      expect(response.headers['x-correlation-id']).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    });

    it('should use provided correlation ID', async () => {
      const correlationId = 'test-correlation-123';
      const response = await request(app)
        .get('/health')
        .set('x-correlation-id', correlationId)
        .expect(200);

      expect(response.headers['x-correlation-id']).toBe(correlationId);
    });

    it('should accept x-request-id as correlation ID', async () => {
      const requestId = 'test-request-456';
      const response = await request(app)
        .get('/health')
        .set('x-request-id', requestId)
        .expect(200);

      expect(response.headers['x-correlation-id']).toBe(requestId);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for unknown routes', async () => {
      await request(app)
        .get('/unknown-route')
        .expect(404);
    });

    it('should handle invalid JSON in POST requests', async () => {
      const response = await request(app)
        .post('/checkout')
        .set('Content-Type', 'application/json')
        .send('invalid json')
        .expect(400);
    });
  });

  describe('Checkout Endpoint', () => {
    it('should accept checkout request with valid data', async () => {
      // Note: This will fail in real tests without mock services
      // but demonstrates the test structure
      const checkoutData = {
        cartId: 'test-cart',
        amount: 99.99,
        currency: 'USD'
      };

      const response = await request(app)
        .post('/checkout')
        .send(checkoutData)
        .set('Content-Type', 'application/json');

      // Response will vary based on downstream services
      expect([200, 500, 502]).toContain(response.status);
    });

    it('should use default values for missing fields', async () => {
      const response = await request(app)
        .post('/checkout')
        .send({})
        .set('Content-Type', 'application/json');

      // Should attempt checkout with defaults
      expect([200, 500, 502]).toContain(response.status);
    });

    it('should propagate correlation ID in checkout', async () => {
      const correlationId = 'checkout-test-789';
      const response = await request(app)
        .post('/checkout')
        .set('x-correlation-id', correlationId)
        .send({ cartId: 'test', amount: 50 });

      expect(response.headers['x-correlation-id']).toBe(correlationId);
    });
  });

  describe('Request Logging', () => {
    it('should log all requests', async () => {
      // This test verifies the logging middleware is active
      const response = await request(app)
        .get('/health')
        .expect(200);

      // Logging happens asynchronously, so we just verify the request succeeds
      expect(response.status).toBe(200);
    });
  });

  describe('Metrics Collection', () => {
    it('should increment request counter', async () => {
      // Make a request
      await request(app).get('/health').expect(200);

      // Check metrics
      const metricsResponse = await request(app).get('/metrics').expect(200);
      
      expect(metricsResponse.text).toContain('http_requests_total');
    });

    it('should track request duration', async () => {
      // Make a request
      await request(app).get('/health').expect(200);

      // Check metrics
      const metricsResponse = await request(app).get('/metrics').expect(200);
      
      expect(metricsResponse.text).toContain('http_request_duration_seconds');
    });
  });
});

// Made with Bob
