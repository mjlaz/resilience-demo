import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const checkoutSuccessRate = new Rate('checkout_success_rate');
const checkoutDuration = new Trend('checkout_duration');
const errorCount = new Counter('error_count');

// Test configuration
export const options = {
  stages: [
    { duration: '30s', target: 10 },   // Ramp up to 10 users
    { duration: '1m', target: 50 },    // Ramp up to 50 users
    { duration: '2m', target: 50 },    // Stay at 50 users
    { duration: '1m', target: 100 },   // Spike to 100 users
    { duration: '2m', target: 100 },   // Stay at 100 users
    { duration: '1m', target: 50 },    // Ramp down to 50
    { duration: '30s', target: 0 },    // Ramp down to 0
  ],
  thresholds: {
    'http_req_duration': ['p(95)<2000', 'p(99)<5000'], // 95% of requests under 2s, 99% under 5s
    'http_req_failed': ['rate<0.1'],                    // Error rate under 10%
    'checkout_success_rate': ['rate>0.9'],              // 90% success rate
    'checkout_duration': ['p(95)<3000'],                // 95% of checkouts under 3s
  },
};

// Environment variables
const FRONTEND_URL = __ENV.FRONTEND_URL || 'http://localhost:8080';
const CATALOG_URL = __ENV.CATALOG_URL || 'http://localhost:8084';
const CART_URL = __ENV.CART_URL || 'http://localhost:8082';
const PAYMENT_URL = __ENV.PAYMENT_URL || 'http://localhost:8081';

export function setup() {
  console.log(`Starting load test against ${FRONTEND_URL}`);
  
  // Verify services are up
  const healthCheck = http.get(`${FRONTEND_URL}/health`);
  if (healthCheck.status !== 200) {
    throw new Error('Frontend service is not healthy');
  }
  
  return { startTime: new Date().toISOString() };
}

export default function () {
  const correlationId = `k6-${__VU}-${__ITER}`;
  const headers = {
    'Content-Type': 'application/json',
    'x-correlation-id': correlationId,
  };

  // Scenario 1: Browse Catalog (40% of traffic)
  if (Math.random() < 0.4) {
    group('Browse Catalog', () => {
      const catalogRes = http.get(`${FRONTEND_URL}/`, { headers });
      
      check(catalogRes, {
        'catalog status is 200': (r) => r.status === 200,
        'catalog response time < 500ms': (r) => r.timings.duration < 500,
      }) || errorCount.add(1);
      
      sleep(1);
    });
  }
  
  // Scenario 2: Add to Cart (30% of traffic)
  else if (Math.random() < 0.7) {
    group('Add to Cart', () => {
      const cartId = `cart-${__VU}`;
      const productId = `p-100${Math.floor(Math.random() * 5) + 1}`;
      
      const addToCartRes = http.post(
        `${CART_URL}/api/v1/carts/${cartId}/items`,
        JSON.stringify({
          productId,
          qty: Math.floor(Math.random() * 3) + 1,
          price: 49.99 + Math.random() * 100,
        }),
        { headers }
      );
      
      check(addToCartRes, {
        'add to cart status is 200': (r) => r.status === 200,
        'add to cart response time < 300ms': (r) => r.timings.duration < 300,
      }) || errorCount.add(1);
      
      sleep(2);
    });
  }
  
  // Scenario 3: Complete Checkout (30% of traffic)
  else {
    group('Complete Checkout', () => {
      const cartId = `cart-${__VU}`;
      const amount = 50 + Math.random() * 450; // $50-$500
      
      const checkoutStart = new Date();
      const checkoutRes = http.post(
        `${FRONTEND_URL}/checkout`,
        JSON.stringify({
          cartId,
          amount,
          currency: 'USD',
        }),
        { headers }
      );
      const checkoutEnd = new Date();
      
      const success = check(checkoutRes, {
        'checkout status is 200': (r) => r.status === 200,
        'checkout has auth': (r) => r.json('auth') !== undefined,
        'checkout has order': (r) => r.json('order') !== undefined,
        'checkout response time < 2000ms': (r) => r.timings.duration < 2000,
      });
      
      checkoutSuccessRate.add(success);
      checkoutDuration.add(checkoutEnd - checkoutStart);
      
      if (!success) {
        errorCount.add(1);
        console.log(`Checkout failed: ${checkoutRes.status} - ${checkoutRes.body}`);
      }
      
      sleep(3);
    });
  }
  
  // Random think time
  sleep(Math.random() * 2);
}

export function teardown(data) {
  console.log(`Load test completed. Started at: ${data.startTime}`);
  
  // Get final metrics from all services
  const services = [
    { name: 'Frontend', url: FRONTEND_URL },
    { name: 'Catalog', url: CATALOG_URL },
    { name: 'Cart', url: CART_URL },
    { name: 'Payment', url: PAYMENT_URL },
  ];
  
  console.log('\n=== Service Health Check ===');
  services.forEach(service => {
    const health = http.get(`${service.url}/health`);
    console.log(`${service.name}: ${health.status === 200 ? 'HEALTHY' : 'UNHEALTHY'}`);
  });
}

// Smoke test configuration (quick validation)
export const smokeTest = {
  stages: [
    { duration: '30s', target: 5 },
    { duration: '30s', target: 5 },
    { duration: '30s', target: 0 },
  ],
};

// Stress test configuration (find breaking point)
export const stressTest = {
  stages: [
    { duration: '1m', target: 50 },
    { duration: '2m', target: 100 },
    { duration: '2m', target: 200 },
    { duration: '2m', target: 300 },
    { duration: '2m', target: 400 },
    { duration: '5m', target: 400 },
    { duration: '2m', target: 0 },
  ],
};

// Spike test configuration (sudden traffic spike)
export const spikeTest = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '10s', target: 200 },  // Sudden spike
    { duration: '1m', target: 200 },
    { duration: '10s', target: 10 },   // Sudden drop
    { duration: '30s', target: 0 },
  ],
};

// Soak test configuration (sustained load)
export const soakTest = {
  stages: [
    { duration: '2m', target: 50 },
    { duration: '30m', target: 50 },  // Sustained load
    { duration: '2m', target: 0 },
  ],
};

// Made with Bob
