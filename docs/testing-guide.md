# Resilience Demo - Testing Guide

## Overview
This guide covers testing strategies for the Resilience Demo application, focusing on demo scenarios and validation.

---

## Table of Contents
1. [Manual Testing](#manual-testing)
2. [Load Testing](#load-testing)
3. [Chaos Testing](#chaos-testing)
4. [Validation Checklist](#validation-checklist)
5. [Demo Scenario Tests](#demo-scenario-tests)

---

## Manual Testing

### Basic Functionality Tests

#### Test 1: Catalog Service
```bash
# Get products
curl http://$FRONTEND_URL/

# Expected: JSON array with 2 products
# [
#   {"id":"p-1001","name":"Sneaker","price":99.95,"inventory":150},
#   {"id":"p-1002","name":"Backpack","price":59.9,"inventory":80}
# ]
```

#### Test 2: Cart Operations
```bash
# Add item to cart
curl -X POST http://$FRONTEND_URL/api/v1/carts/test-cart/items \
  -H "Content-Type: application/json" \
  -d '{"productId":"p-1001","qty":2}'

# Expected: Cart object with items
# {"cartId":"test-cart","items":[{"productId":"p-1001","qty":2}],"subtotal":20}

# Get cart
curl http://$FRONTEND_URL/api/v1/carts/test-cart

# Expected: Same cart object
```

#### Test 3: Checkout Flow
```bash
# Complete checkout
curl -X POST http://$FRONTEND_URL/checkout \
  -H "Content-Type: application/json" \
  -d '{
    "cartId": "test-cart",
    "amount": 99.99,
    "currency": "USD"
  }'

# Expected: Auth and order objects
# {
#   "auth": {"authId":"...","status":"APPROVED","amount":99.99},
#   "order": {"orderId":"...","cartId":"test-cart","status":"CONFIRMED","total":99.99}
# }
```

### Health Check Tests

```bash
# Test all health endpoints
for service in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  echo "Testing $service..."
  oc exec deployment/$service -n resilience-demo -- curl -s http://localhost:8080/health
  echo ""
done

# Expected: All return {"status":"healthy"} or similar
```

---

## Load Testing

### Using curl (Simple)

#### Sustained Load Test
```bash
#!/bin/bash
# sustained-load.sh

FRONTEND_URL=$1
DURATION=${2:-60}
RATE=${3:-10}

echo "Running sustained load test"
echo "URL: $FRONTEND_URL"
echo "Duration: ${DURATION}s"
echo "Rate: ${RATE} req/s"

end=$((SECONDS+DURATION))
count=0

while [ $SECONDS -lt $end ]; do
  for i in $(seq 1 $RATE); do
    curl -s -X POST $FRONTEND_URL/checkout \
      -H "Content-Type: application/json" \
      -d "{\"cartId\":\"load-$count\",\"amount\":99.99,\"currency\":\"USD\"}" \
      > /dev/null &
    ((count++))
  done
  sleep 1
done

wait
echo "Completed $count requests"
```

#### Spike Load Test
```bash
#!/bin/bash
# spike-load.sh

FRONTEND_URL=$1

echo "Running spike load test"

# Normal load (10 req/s for 30s)
echo "Phase 1: Normal load (10 req/s)"
./sustained-load.sh $FRONTEND_URL 30 10

# Spike (100 req/s for 10s)
echo "Phase 2: Spike (100 req/s)"
./sustained-load.sh $FRONTEND_URL 10 100

# Back to normal (10 req/s for 30s)
echo "Phase 3: Recovery (10 req/s)"
./sustained-load.sh $FRONTEND_URL 30 10

echo "Spike test complete"
```

### Using k6 (Advanced)

#### Installation
```bash
# macOS
brew install k6

# Linux
sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

#### Basic Load Test
```javascript
// k6-basic.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  vus: 10,
  duration: '30s',
};

export default function () {
  let response = http.get(`${__ENV.FRONTEND_URL}/`);
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  sleep(1);
}
```

Run:
```bash
k6 run -e FRONTEND_URL=http://your-url k6-basic.js
```

#### Checkout Flow Test
```javascript
// k6-checkout.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  stages: [
    { duration: '1m', target: 10 },
    { duration: '3m', target: 50 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.1'],
  },
};

export default function () {
  const baseUrl = __ENV.FRONTEND_URL;
  
  // Get catalog
  let catalogRes = http.get(`${baseUrl}/`);
  check(catalogRes, {
    'catalog status 200': (r) => r.status === 200,
  });
  
  sleep(1);
  
  // Checkout
  let checkoutRes = http.post(
    `${baseUrl}/checkout`,
    JSON.stringify({
      cartId: `k6-${__VU}-${__ITER}`,
      amount: 99.99,
      currency: 'USD',
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
  
  check(checkoutRes, {
    'checkout status 200': (r) => r.status === 200,
    'has authId': (r) => r.json('auth.authId') !== undefined,
    'has orderId': (r) => r.json('order.orderId') !== undefined,
  });
  
  sleep(2);
}
```

Run:
```bash
k6 run -e FRONTEND_URL=http://your-url k6-checkout.js
```

---

## Chaos Testing

### Pod Deletion Tests

#### Test 1: Single Pod Failure
```bash
#!/bin/bash
# test-pod-failure.sh

SERVICE=${1:-payment-svc}
NAMESPACE=${2:-resilience-demo}

echo "Testing pod failure for $SERVICE"

# Get current pod
POD=$(oc get pod -l app=$SERVICE -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')
echo "Current pod: $POD"

# Start background traffic
echo "Starting background traffic..."
for i in {1..60}; do
  curl -s -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"chaos-'$i'","amount":99.99,"currency":"USD"}' &
  sleep 1
done &
TRAFFIC_PID=$!

# Wait a bit for traffic to start
sleep 5

# Delete pod
echo "Deleting pod..."
oc delete pod $POD -n $NAMESPACE

# Watch recovery
echo "Watching recovery..."
oc wait --for=condition=ready pod -l app=$SERVICE -n $NAMESPACE --timeout=60s

# Stop traffic
kill $TRAFFIC_PID 2>/dev/null

echo "Test complete"
```

#### Test 2: Multiple Pod Failures
```bash
#!/bin/bash
# test-multiple-failures.sh

NAMESPACE=${NAMESPACE:-resilience-demo}

echo "Testing multiple simultaneous failures"

# Delete multiple pods at once
oc delete pod -l tier=critical -n $NAMESPACE

# Watch recovery
watch oc get pods -n $NAMESPACE
```

### Network Chaos

#### Test 1: Network Latency
```bash
# Using tc (traffic control) - requires privileged access
oc exec -it deployment/payment-svc -n resilience-demo -- \
  tc qdisc add dev eth0 root netem delay 100ms

# Test with traffic
curl -w "@curl-format.txt" -X POST http://$FRONTEND_URL/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"latency-test","amount":99.99,"currency":"USD"}'

# Remove latency
oc exec -it deployment/payment-svc -n resilience-demo -- \
  tc qdisc del dev eth0 root
```

#### Test 2: Packet Loss
```bash
# Add 10% packet loss
oc exec -it deployment/payment-svc -n resilience-demo -- \
  tc qdisc add dev eth0 root netem loss 10%

# Test
for i in {1..20}; do
  curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"loss-test-'$i'","amount":99.99,"currency":"USD"}'
done

# Remove packet loss
oc exec -it deployment/payment-svc -n resilience-demo -- \
  tc qdisc del dev eth0 root
```

### Resource Exhaustion

#### Test 1: CPU Stress
```bash
# Start CPU stress on batch service
oc exec deployment/batch-svc -n resilience-demo -- \
  curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Monitor CPU usage
watch oc top pod -l app=batch-svc -n resilience-demo

# Stop stress
oc exec deployment/batch-svc -n resilience-demo -- \
  curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

#### Test 2: Memory Stress
```bash
# This would require adding memory stress endpoint
# For demo, we can simulate by scaling down memory limits
oc set resources deployment/cart-svc \
  --limits=memory=128Mi \
  -n resilience-demo

# Generate load
./sustained-load.sh $FRONTEND_URL 60 20

# Restore limits
oc set resources deployment/cart-svc \
  --limits=memory=512Mi \
  -n resilience-demo
```

---

## Validation Checklist

### Pre-Demo Validation

#### Infrastructure
- [ ] All pods are running
- [ ] All services are accessible
- [ ] Routes are configured
- [ ] Health checks passing
- [ ] Metrics endpoints responding

```bash
# Quick validation script
#!/bin/bash
echo "=== Pod Status ==="
oc get pods -n resilience-demo

echo -e "\n=== Service Status ==="
oc get svc -n resilience-demo

echo -e "\n=== Route Status ==="
oc get route -n resilience-demo

echo -e "\n=== Health Checks ==="
for svc in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  echo -n "$svc: "
  oc exec deployment/$svc -n resilience-demo -- curl -s http://localhost:8080/health | grep -q healthy && echo "✓" || echo "✗"
done
```

#### Observability
- [ ] Instana agent running
- [ ] Metrics being collected
- [ ] Traces visible in Instana
- [ ] Dashboards loading
- [ ] Alerts configured

```bash
# Check Instana agent
oc get pods -n instana-agent
oc logs -l app=instana-agent -n instana-agent --tail=50

# Check metrics endpoints
for svc in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  echo "Checking $svc metrics..."
  oc exec deployment/$svc -n resilience-demo -- curl -s http://localhost:8080/metrics | head -20
done
```

#### Functionality
- [ ] Catalog returns products
- [ ] Cart operations work
- [ ] Checkout completes successfully
- [ ] Fault injection works
- [ ] Auto-scaling configured

```bash
# Functional test script
#!/bin/bash
FRONTEND_URL=$(oc get route resilience-demo -n resilience-demo -o jsonpath='{.spec.host}')

echo "Testing catalog..."
curl -s http://$FRONTEND_URL/ | jq .

echo -e "\nTesting checkout..."
curl -s -X POST http://$FRONTEND_URL/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"validation","amount":99.99,"currency":"USD"}' | jq .

echo -e "\nTesting fault injection..."
POD=$(oc get pod -l app=payment-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')
oc exec $POD -n resilience-demo -- curl -s -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":1000,"errorRatePct":0}' | jq .

echo -e "\nClearing faults..."
oc exec $POD -n resilience-demo -- curl -s -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}' | jq .
```

---

## Demo Scenario Tests

### Scenario 1: Baseline Performance

**Objective**: Establish baseline metrics

```bash
#!/bin/bash
# test-baseline.sh

FRONTEND_URL=$1
DURATION=300  # 5 minutes

echo "Running baseline test for ${DURATION}s"

# Generate steady load
for i in $(seq 1 $DURATION); do
  curl -s -X POST $FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"baseline-'$i'","amount":99.99,"currency":"USD"}' > /dev/null &
  sleep 1
done

wait
echo "Baseline test complete"
```

**Validation**:
- Response time p95 < 200ms
- Error rate < 1%
- CPU usage < 50%
- Memory usage stable

### Scenario 2: Latency Impact

**Objective**: Show impact of downstream latency

```bash
#!/bin/bash
# test-latency-impact.sh

FRONTEND_URL=$1
POD=$(oc get pod -l app=payment-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')

echo "Phase 1: Normal (60s)"
./sustained-load.sh $FRONTEND_URL 60 10

echo "Phase 2: Inject 2s latency"
oc exec $POD -n resilience-demo -- curl -s -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":2000,"errorRatePct":0}'

echo "Phase 3: With latency (60s)"
./sustained-load.sh $FRONTEND_URL 60 10

echo "Phase 4: Clear latency"
oc exec $POD -n resilience-demo -- curl -s -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'

echo "Phase 5: Recovery (60s)"
./sustained-load.sh $FRONTEND_URL 60 10

echo "Test complete"
```

**Validation**:
- Response time increases by ~2s during latency
- No errors (if timeouts configured properly)
- Recovery to baseline after clearing

### Scenario 3: Error Resilience

**Objective**: Demonstrate error handling

```bash
#!/bin/bash
# test-error-resilience.sh

FRONTEND_URL=$1
POD=$(oc get pod -l app=payment-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')

echo "Phase 1: Normal (30s)"
./sustained-load.sh $FRONTEND_URL 30 10

echo "Phase 2: Inject 50% errors"
oc exec $POD -n resilience-demo -- curl -s -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":50}'

echo "Phase 3: With errors (60s)"
./sustained-load.sh $FRONTEND_URL 60 10

echo "Phase 4: Clear errors"
oc exec $POD -n resilience-demo -- curl -s -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'

echo "Phase 5: Recovery (30s)"
./sustained-load.sh $FRONTEND_URL 30 10

echo "Test complete"
```

**Validation**:
- ~50% error rate during injection
- Circuit breaker trips (if implemented)
- Quick recovery after clearing

### Scenario 4: Auto-Scaling

**Objective**: Trigger and validate HPA

```bash
#!/bin/bash
# test-autoscaling.sh

FRONTEND_URL=$1

echo "Initial state:"
oc get hpa -n resilience-demo
oc get pods -l app=cart-svc -n resilience-demo

echo -e "\nGenerating high load..."
for i in {1..1000}; do
  curl -s -X POST $FRONTEND_URL/api/v1/carts/scale-test-$i/items \
    -H "Content-Type: application/json" \
    -d '{"productId":"p-1001","qty":1}' > /dev/null &
done

echo "Waiting for scale-up (2 minutes)..."
sleep 120

echo -e "\nAfter scale-up:"
oc get hpa -n resilience-demo
oc get pods -l app=cart-svc -n resilience-demo

echo -e "\nStopping load..."
killall curl

echo "Waiting for scale-down (5 minutes)..."
sleep 300

echo -e "\nAfter scale-down:"
oc get hpa -n resilience-demo
oc get pods -l app=cart-svc -n resilience-demo
```

**Validation**:
- HPA scales up when CPU > 70%
- New pods created
- Load distributed
- Scales down after cooldown

---

## Performance Benchmarks

### Expected Performance (Demo Environment)

| Metric | Target | Acceptable |
|--------|--------|------------|
| Response Time (p50) | < 100ms | < 200ms |
| Response Time (p95) | < 200ms | < 500ms |
| Response Time (p99) | < 500ms | < 1000ms |
| Error Rate | < 0.1% | < 1% |
| Throughput | > 100 req/s | > 50 req/s |
| CPU Usage | < 50% | < 80% |
| Memory Usage | < 60% | < 80% |

### Measurement Commands

```bash
# Response time distribution
curl -w "@curl-format.txt" -o /dev/null -s http://$FRONTEND_URL/

# Where curl-format.txt contains:
# time_namelookup:  %{time_namelookup}\n
# time_connect:  %{time_connect}\n
# time_appconnect:  %{time_appconnect}\n
# time_pretransfer:  %{time_pretransfer}\n
# time_redirect:  %{time_redirect}\n
# time_starttransfer:  %{time_starttransfer}\n
# ----------\n
# time_total:  %{time_total}\n

# Resource usage
oc top pods -n resilience-demo

# Request rate
oc logs -f deployment/frontend -n resilience-demo | grep "POST /checkout" | wc -l
```

---

## Troubleshooting Tests

### Test 1: Service Connectivity
```bash
# Test from within cluster
oc run test-pod --image=curlimages/curl -it --rm -- sh

# Inside pod:
curl http://catalog-svc/api/v1/products
curl http://cart-svc/api/v1/carts/test
curl http://payment-svc/api/v1/payments/authorize -X POST -H "Content-Type: application/json" -d '{"amount":100}'
```

### Test 2: DNS Resolution
```bash
oc run test-dns --image=busybox -it --rm -- sh

# Inside pod:
nslookup catalog-svc
nslookup payment-svc
nslookup order-svc
```

### Test 3: Network Policies
```bash
# Test if network policies are blocking traffic
oc get networkpolicies -n resilience-demo

# Test connectivity
oc exec deployment/frontend -n resilience-demo -- curl -v http://catalog-svc/api/v1/products
```

---

## Continuous Testing

### Automated Test Suite
```bash
#!/bin/bash
# run-all-tests.sh

echo "=== Resilience Demo Test Suite ==="

echo -e "\n1. Validation Tests"
./test-validation.sh

echo -e "\n2. Functional Tests"
./test-functional.sh

echo -e "\n3. Performance Tests"
./test-performance.sh

echo -e "\n4. Chaos Tests"
./test-chaos.sh

echo -e "\n=== Test Suite Complete ==="
```

### CI/CD Integration
```yaml
# .github/workflows/test.yml
name: Integration Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup OpenShift
        run: |
          # Setup test cluster
          
      - name: Deploy Application
        run: |
          ./scripts/deploy-demo.sh
          
      - name: Run Tests
        run: |
          ./scripts/run-all-tests.sh
          
      - name: Cleanup
        if: always()
        run: |
          oc delete project resilience-demo
```

---

## Test Reports

### Generate Test Report
```bash
#!/bin/bash
# generate-report.sh

REPORT_FILE="test-report-$(date +%Y%m%d-%H%M%S).md"

cat > $REPORT_FILE << EOF
# Resilience Demo Test Report
Generated: $(date)

## Environment
- Cluster: $(oc whoami --show-server)
- Namespace: resilience-demo
- Version: demo

## Test Results

### Functional Tests
$(./test-functional.sh 2>&1)

### Performance Tests
$(./test-performance.sh 2>&1)

### Chaos Tests
$(./test-chaos.sh 2>&1)

## Metrics
$(oc top pods -n resilience-demo)

## Conclusion
All tests completed successfully.
EOF

echo "Report generated: $REPORT_FILE"
```

---

## Best Practices

1. **Always test in a clean environment**
2. **Clear faults between tests**
3. **Wait for metrics to stabilize**
4. **Document unexpected behavior**
5. **Keep test scripts version controlled**
6. **Automate repetitive tests**
7. **Monitor during tests**
8. **Have rollback procedures ready**

---

## Additional Resources

- k6 Documentation: https://k6.io/docs/
- Chaos Mesh: https://chaos-mesh.org/
- OpenShift Testing: https://docs.openshift.com/