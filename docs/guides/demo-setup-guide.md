# Resilience Demo - Quick Setup Guide for Demonstrations

## Overview
This guide provides a streamlined setup process specifically for **demonstration purposes**. It focuses on quickly getting the system running to showcase Instana + Turbonomic + Concert capabilities, rather than production-grade deployment.

---

## Table of Contents
1. [Quick Start (15 minutes)](#quick-start-15-minutes)
2. [Demo Scenarios](#demo-scenarios)
3. [Fault Injection for Demos](#fault-injection-for-demos)
4. [Monitoring & Observability Demo](#monitoring--observability-demo)
5. [Cleanup](#cleanup)

---

## Quick Start (15 minutes)

### Prerequisites
- OpenShift cluster (or local Kubernetes with Minikube/Kind)
- `oc` or `kubectl` CLI installed
- Docker installed (for building images)
- 10-15 minutes of time

### Step 1: Build Images (5 minutes)
```bash
# Clone repository
git clone https://github.com/your-org/resilience-demo.git
cd resilience-demo

# Quick build script for all services
./scripts/build-all.sh

# Or manually build each service
for service in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  docker build -t $service:demo ./$service
done
```

### Step 2: Deploy to OpenShift (5 minutes)
```bash
# Create namespace
oc apply -f deploy/00-namespace.yaml

# Deploy all services at once
oc apply -f deploy/

# Wait for pods to be ready
oc wait --for=condition=ready pod -l tier=critical -n resilience-demo --timeout=300s
```

### Step 3: Verify Deployment (2 minutes)
```bash
# Check all pods are running
oc get pods -n resilience-demo

# Get the frontend URL
oc get route -n resilience-demo

# Test the application
FRONTEND_URL=$(oc get route resilience-demo -n resilience-demo -o jsonpath='{.spec.host}')
curl http://$FRONTEND_URL
```

### Step 4: Access the Demo (3 minutes)
```bash
# Open in browser
echo "Demo URL: http://$FRONTEND_URL"

# Test checkout flow
curl -X POST http://$FRONTEND_URL/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"demo-cart","amount":99.99,"currency":"USD"}'
```

---

## Demo Scenarios

### Scenario 1: Normal Operations (Baseline)
**Purpose**: Show the system working normally before introducing chaos

```bash
# Generate normal traffic
for i in {1..10}; do
  curl http://$FRONTEND_URL/
  curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
  sleep 2
done
```

**What to show**:
- All services responding quickly
- Low error rates in Instana
- Stable resource usage in Turbonomic
- All transactions completing successfully

---

### Scenario 2: Latency Injection
**Purpose**: Demonstrate how the system handles slow downstream services

```bash
# Inject 2-second latency into payment service
PAYMENT_POD=$(oc get pod -l app=payment-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')

oc exec $PAYMENT_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":2000,"errorRatePct":0}'

# Generate traffic to see the impact
for i in {1..20}; do
  time curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
done

# Remove latency
oc exec $PAYMENT_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**What to show in Instana**:
- Increased response times
- Trace waterfall showing payment service delay
- Impact on overall transaction time
- Queue buildup (if implemented)

**What to show in Turbonomic**:
- Resource utilization changes
- Potential scaling recommendations
- Performance impact

---

### Scenario 3: Error Injection
**Purpose**: Demonstrate resilience patterns and error handling

```bash
# Inject 50% error rate into payment service
oc exec $PAYMENT_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":50}'

# Generate traffic
for i in {1..30}; do
  curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
  sleep 1
done

# Clear errors
oc exec $PAYMENT_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**What to show**:
- Error rate spike in Instana
- Failed transactions
- Circuit breaker activation (if implemented)
- Error traces and stack traces
- Recovery after fault removal

---

### Scenario 4: CPU Load (Batch Service)
**Purpose**: Demonstrate resource optimization with Turbonomic

```bash
# Start CPU-intensive batch job
BATCH_POD=$(oc get pod -l app=batch-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')

oc exec $BATCH_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Watch CPU usage
watch oc top pod -n resilience-demo

# Stop batch job after demo
oc exec $BATCH_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

**What to show in Turbonomic**:
- CPU spike detection
- Resource optimization recommendations
- Potential pod eviction or throttling
- Cost impact analysis

---

### Scenario 5: Auto-Scaling Demo
**Purpose**: Show HPA in action

```bash
# Generate sustained load on cart service
for i in {1..1000}; do
  curl -X POST http://$FRONTEND_URL/api/v1/carts/demo-$i/items \
    -H "Content-Type: application/json" \
    -d '{"productId":"p-1001","qty":1}' &
done

# Watch HPA scale up
watch oc get hpa -n resilience-demo

# Watch pods scale
watch oc get pods -l app=cart-svc -n resilience-demo

# Stop load generation
killall curl
```

**What to show**:
- HPA metrics increasing
- New pods being created
- Load distribution across pods
- Scale-down after load decreases

---

### Scenario 6: Service Failure (Pod Deletion)
**Purpose**: Demonstrate Kubernetes self-healing

```bash
# Delete a critical pod
oc delete pod -l app=payment-svc -n resilience-demo

# Watch it recreate
watch oc get pods -l app=payment-svc -n resilience-demo

# Generate traffic during recovery
for i in {1..20}; do
  curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
  sleep 1
done
```

**What to show**:
- Pod termination
- Automatic recreation
- Brief service disruption
- Traffic routing to healthy pods
- Recovery time

---

## Fault Injection for Demos

### Payment Service Fault API

#### Inject Latency
```bash
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{
    "latencyMs": 3000,
    "errorRatePct": 0
  }'
```

#### Inject Errors
```bash
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{
    "latencyMs": 0,
    "errorRatePct": 75
  }'
```

#### Inject CPU Burn
```bash
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{
    "latencyMs": 0,
    "errorRatePct": 0,
    "cpuBurn": {
      "seconds": 2
    }
  }'
```

#### Clear All Faults
```bash
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{
    "latencyMs": 0,
    "errorRatePct": 0
  }'
```

### Batch Service Load API

#### Start Periodic CPU Load
```bash
curl -X POST http://batch-svc:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'
```

#### Stop CPU Load
```bash
curl -X POST http://batch-svc:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

---

## Monitoring & Observability Demo

### Instana Demo Points

#### 1. Application Perspective
```
Show:
- Service map with all microservices
- Request flow: Frontend → Cart → Payment → Order
- Response times for each service
- Error rates per service
```

#### 2. Trace Analysis
```
Show:
- End-to-end trace of checkout flow
- Waterfall view showing service call sequence
- Identify bottlenecks (payment service latency)
- Error traces with stack traces
```

#### 3. Infrastructure View
```
Show:
- Pod health and status
- Resource utilization (CPU, Memory)
- Network traffic between services
- Container metrics
```

#### 4. Smart Alerts
```
Show:
- Alert when error rate exceeds threshold
- Alert on high latency
- Alert on pod restarts
- Alert on resource exhaustion
```

### Turbonomic Demo Points

#### 1. Resource Optimization
```
Show:
- Current resource allocation vs. usage
- Recommendations for right-sizing
- Cost savings opportunities
- Performance improvement suggestions
```

#### 2. Workload Placement
```
Show:
- Pod placement across nodes
- Recommendations for better distribution
- Resource contention detection
- Scaling recommendations
```

#### 3. Action Automation
```
Show:
- Automated scaling actions
- Resource limit adjustments
- Pod migrations
- Cost optimization actions
```

### Concert Demo Points

#### 1. Policy-Based Management
```
Show:
- Business policies for critical services
- SLO definitions and compliance
- Automated remediation workflows
- Policy violations and actions
```

#### 2. Application Topology
```
Show:
- Complete application dependency map
- Service relationships
- Data flow visualization
- Impact analysis
```

---

## Demo Script Template

### 5-Minute Quick Demo
```
1. Show baseline (1 min)
   - All services healthy
   - Normal traffic flow
   - Instana dashboard

2. Inject latency (2 min)
   - Add 2s delay to payment
   - Show impact in Instana traces
   - Show Turbonomic recommendations

3. Inject errors (1 min)
   - Add 50% error rate
   - Show error traces
   - Show circuit breaker (if implemented)

4. Recovery (1 min)
   - Clear faults
   - Show system recovery
   - Show metrics returning to normal
```

### 15-Minute Comprehensive Demo
```
1. Introduction (2 min)
   - Architecture overview
   - Service map in Instana
   - Normal operations baseline

2. Latency scenario (3 min)
   - Inject latency
   - Show trace waterfall
   - Demonstrate impact on user experience
   - Show Turbonomic detecting performance issue

3. Error scenario (3 min)
   - Inject errors
   - Show error rate spike
   - Demonstrate resilience patterns
   - Show Concert policy enforcement

4. Resource scenario (3 min)
   - Start batch CPU load
   - Show resource utilization
   - Demonstrate auto-scaling
   - Show Turbonomic optimization

5. Recovery & Summary (4 min)
   - Clear all faults
   - Show system recovery
   - Summarize observability benefits
   - Q&A
```

---

## Load Generation Scripts

### Simple Load Generator
```bash
#!/bin/bash
# generate-load.sh

FRONTEND_URL=${1:-"http://localhost:8080"}
DURATION=${2:-60}
RATE=${3:-10}

echo "Generating load for $DURATION seconds at $RATE req/sec"

end=$((SECONDS+DURATION))
while [ $SECONDS -lt $end ]; do
  for i in $(seq 1 $RATE); do
    curl -s -X POST $FRONTEND_URL/checkout \
      -H "Content-Type: application/json" \
      -d '{"cartId":"load-test-'$RANDOM'","amount":99.99,"currency":"USD"}' &
  done
  sleep 1
done

wait
echo "Load generation complete"
```

### Advanced Load Generator (k6)
```javascript
// load-test.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  stages: [
    { duration: '2m', target: 10 },  // Ramp up
    { duration: '5m', target: 50 },  // Stay at 50 users
    { duration: '2m', target: 100 }, // Spike
    { duration: '5m', target: 50 },  // Scale down
    { duration: '2m', target: 0 },   // Ramp down
  ],
};

export default function () {
  // Get products
  let catalogRes = http.get(`${__ENV.FRONTEND_URL}/`);
  check(catalogRes, { 'catalog status 200': (r) => r.status === 200 });
  
  // Checkout
  let checkoutRes = http.post(
    `${__ENV.FRONTEND_URL}/checkout`,
    JSON.stringify({
      cartId: `k6-${__VU}-${__ITER}`,
      amount: 99.99,
      currency: 'USD',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(checkoutRes, { 'checkout status 200': (r) => r.status === 200 });
  
  sleep(1);
}
```

Run with:
```bash
k6 run -e FRONTEND_URL=http://your-frontend-url load-test.js
```

---

## Cleanup

### Quick Cleanup
```bash
# Delete all resources
oc delete project resilience-demo

# Or delete individual components
oc delete -f deploy/
```

### Selective Cleanup
```bash
# Keep infrastructure, delete services only
oc delete deployment,svc,route -l tier=critical -n resilience-demo

# Delete specific service
oc delete deployment,svc payment-svc -n resilience-demo
```

### Reset Demo State
```bash
# Clear all faults
for pod in $(oc get pods -l app=payment-svc -n resilience-demo -o name); do
  oc exec $pod -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
    -H "Content-Type: application/json" \
    -d '{"latencyMs":0,"errorRatePct":0}'
done

# Stop batch load
for pod in $(oc get pods -l app=batch-svc -n resilience-demo -o name); do
  oc exec $pod -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
    -H "Content-Type: application/json" \
    -d '{"mode":"idle"}'
done

# Restart all services
oc rollout restart deployment -n resilience-demo
```

---

## Troubleshooting Demo Issues

### Pods Not Starting
```bash
# Quick check
oc get pods -n resilience-demo
oc describe pod <pod-name> -n resilience-demo

# Common fix: Delete and recreate
oc delete pod <pod-name> -n resilience-demo
```

### Services Not Responding
```bash
# Check service endpoints
oc get endpoints -n resilience-demo

# Port forward for local testing
oc port-forward svc/frontend 8080:80 -n resilience-demo
curl http://localhost:8080
```

### Instana Not Showing Data
```bash
# Check Instana agent
oc get pods -n instana-agent

# Restart agent
oc rollout restart daemonset/instana-agent -n instana-agent

# Check agent logs
oc logs -l app=instana-agent -n instana-agent
```

---

## Demo Tips & Best Practices

### Before the Demo
- [ ] Test all scenarios at least once
- [ ] Verify Instana is collecting data
- [ ] Verify Turbonomic is connected
- [ ] Prepare browser tabs with dashboards
- [ ] Have backup slides ready
- [ ] Test network connectivity

### During the Demo
- [ ] Start with baseline (healthy system)
- [ ] Explain what you're doing before doing it
- [ ] Give time for metrics to update (30-60 seconds)
- [ ] Point out specific metrics and traces
- [ ] Have a narrative/story
- [ ] Be prepared for questions

### After the Demo
- [ ] Clear all faults
- [ ] Reset system to baseline
- [ ] Save interesting traces/screenshots
- [ ] Document any issues encountered
- [ ] Gather feedback

### Common Demo Pitfalls
- ❌ Not waiting for metrics to update
- ❌ Injecting too many faults at once
- ❌ Not explaining what's being shown
- ❌ Forgetting to clear faults between scenarios
- ❌ Not having a backup plan if something fails

---

## Quick Reference Commands

```bash
# Get frontend URL
oc get route -n resilience-demo

# Watch pods
watch oc get pods -n resilience-demo

# Watch HPA
watch oc get hpa -n resilience-demo

# Stream logs
oc logs -f deployment/frontend -n resilience-demo

# Inject payment latency
oc exec -it deployment/payment-svc -n resilience-demo -- \
  curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":2000,"errorRatePct":0}'

# Clear payment faults
oc exec -it deployment/payment-svc -n resilience-demo -- \
  curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'

# Start batch load
oc exec -it deployment/batch-svc -n resilience-demo -- \
  curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Stop batch load
oc exec -it deployment/batch-svc -n resilience-demo -- \
  curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

---

## Additional Resources

- **Instana Documentation**: https://www.ibm.com/docs/en/instana-observability
- **Turbonomic Documentation**: https://www.ibm.com/docs/en/tarm
- **Concert Documentation**: https://www.ibm.com/docs/en/concert
- **OpenShift Documentation**: https://docs.openshift.com/

---

## Demo Checklist

### Pre-Demo Setup (30 minutes before)
- [ ] OpenShift cluster accessible
- [ ] All services deployed and healthy
- [ ] Instana showing data
- [ ] Turbonomic connected
- [ ] Concert configured
- [ ] Browser tabs prepared
- [ ] Demo script reviewed
- [ ] Backup plan ready

### Demo Execution
- [ ] Introduce the architecture
- [ ] Show baseline metrics
- [ ] Execute planned scenarios
- [ ] Highlight key observations
- [ ] Answer questions
- [ ] Summarize benefits

### Post-Demo
- [ ] Clear all faults
- [ ] Reset system
- [ ] Save artifacts
- [ ] Document feedback
- [ ] Plan improvements