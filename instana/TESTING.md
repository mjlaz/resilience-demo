# 🧪 Testing Guide - IBM Observability Integration

## 🎯 Purpose

This guide helps testers validate the IBM observability stack integration (Instana, Turbonomic, Concert).

---

## 📋 Pre-Testing Checklist

### Environment Setup
- [ ] Node.js 20 LTS installed
- [ ] Docker Desktop installed and running
- [ ] Git repository cloned
- [ ] All dependencies installed (`npm install` in each service)

### Accounts Required
- [ ] IBM Instana trial account (https://www.instana.com/trial/)
- [ ] IBM Turbonomic trial (optional for Phase 2)
- [ ] IBM Concert access (optional for Phase 3)

---

## 🔍 Phase 1: Instana Integration Testing

### Test 1.1: Installation Verification

**Objective:** Verify Instana collector is installed in all services

**Steps:**
```bash
# Check each service
cd catalog-svc && npm list @instana/collector
cd ../cart-svc && npm list @instana/collector
cd ../payment-svc && npm list @instana/collector
cd ../order-svc && npm list @instana/collector
cd ../batch-svc && npm list @instana/collector
cd ../frontend && npm list @instana/collector
```

**Expected Result:**
- Each service shows `@instana/collector@latest` installed
- No errors or warnings

**Status:** ☐ Pass ☐ Fail

---

### Test 1.2: Configuration Setup

**Objective:** Verify Instana configuration is correct

**Steps:**
```bash
# Check if .env exists
ls -la instana/.env

# Verify docker-compose file
cat instana/docker-compose.yml

# Check instrumentation files
ls -la shared/instana-*.js
```

**Expected Result:**
- `instana/.env` exists with valid credentials
- `docker-compose.yml` is present
- Instrumentation files exist

**Status:** ☐ Pass ☐ Fail

---

### Test 1.3: Agent Startup

**Objective:** Verify Instana agent starts successfully

**Steps:**
```bash
cd instana
docker-compose up -d
docker-compose ps
docker-compose logs
```

**Expected Result:**
- Agent container is running
- Logs show successful connection to Instana backend
- No error messages

**Status:** ☐ Pass ☐ Fail

---

### Test 1.4: Service Instrumentation

**Objective:** Verify services start with Instana enabled

**Steps:**
```bash
# Stop existing services
./scripts/stop-local.sh

# Start with Instana
./scripts/start-local.sh

# Check logs
tail -f logs/catalog-svc.log
tail -f logs/cart-svc.log
tail -f logs/payment-svc.log
```

**Expected Result:**
- All services start without errors
- Logs show "✓ Instana instrumentation enabled"
- No crashes or warnings

**Status:** ☐ Pass ☐ Fail

---

### Test 1.5: Service Discovery

**Objective:** Verify services appear in Instana dashboard

**Steps:**
1. Log in to Instana dashboard
2. Navigate to **Infrastructure** → **Hosts**
3. Find your local machine
4. Navigate to **Applications** → **Services**
5. Look for all 6 services

**Expected Result:**
- Local machine visible in Infrastructure
- All 6 services visible:
  - catalog-svc
  - cart-svc
  - payment-svc
  - order-svc
  - batch-svc
  - frontend

**Status:** ☐ Pass ☐ Fail

---

### Test 1.6: Distributed Tracing

**Objective:** Verify end-to-end traces are captured

**Steps:**
```bash
# Generate traffic
curl http://localhost:8080/api/products

# Make a purchase
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"test-123","amount":100,"currency":"USD"}'

# Open shop UI
open http://localhost:5173
# Click around, add items to cart, checkout
```

**Wait 1-2 minutes, then check Instana:**
1. Go to **Applications** → **Services**
2. Click on **frontend** service
3. Click **Calls** tab
4. Select a recent trace
5. Verify trace shows all services involved

**Expected Result:**
- Traces appear within 2 minutes
- Trace shows service-to-service calls
- Timing information is accurate
- No broken traces

**Status:** ☐ Pass ☐ Fail

---

### Test 1.7: Business Metrics

**Objective:** Verify custom business metrics are tracked

**Steps:**
1. Generate various operations:
   ```bash
   # View products
   curl http://localhost:8080/api/products
   
   # Add to cart
   curl -X POST http://localhost:8080/api/cart \
     -H "Content-Type: application/json" \
     -d '{"productId":"p-1001","quantity":2}'
   
   # Checkout
   curl -X POST http://localhost:8080/checkout \
     -H "Content-Type: application/json" \
     -d '{"cartId":"test-456","amount":199.90,"currency":"USD"}'
   ```

2. Check Instana dashboard:
   - Go to service details
   - Look for custom annotations
   - Check for business metrics

**Expected Result:**
- Custom annotations visible on traces
- Business metrics tracked:
  - catalog.view
  - cart.add
  - payment.transaction
  - order.create

**Status:** ☐ Pass ☐ Fail

---

### Test 1.8: Service Map

**Objective:** Verify service dependency map is accurate

**Steps:**
1. In Instana, go to **Applications** → **Services**
2. Click on **frontend** service
3. View **Dependencies** or **Service Map**

**Expected Result:**
- Service map shows all 6 services
- Dependencies are correct:
  - frontend → catalog-svc
  - frontend → cart-svc
  - frontend → payment-svc
  - frontend → order-svc
- No missing or incorrect connections

**Status:** ☐ Pass ☐ Fail

---

### Test 1.9: Performance Impact

**Objective:** Verify Instana has minimal performance impact

**Steps:**
```bash
# Run load test
cd tests/load
k6 run k6-load-test.js --vus 10 --duration 30s

# Check response times
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:8080/api/products
```

**Expected Result:**
- Response times <100ms overhead
- No significant CPU/memory increase
- Services remain stable under load

**Status:** ☐ Pass ☐ Fail

---

### Test 1.10: Error Tracking

**Objective:** Verify errors are captured and tracked

**Steps:**
```bash
# Trigger an error (invalid request)
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"invalid":"data"}'

# Check Instana for error
```

**Expected Result:**
- Error appears in Instana
- Stack trace is captured
- Error is marked on trace
- Error details are complete

**Status:** ☐ Pass ☐ Fail

---

## 📊 Phase 1 Results Summary

| Test | Status | Notes |
|------|--------|-------|
| 1.1 Installation | ☐ | |
| 1.2 Configuration | ☐ | |
| 1.3 Agent Startup | ☐ | |
| 1.4 Service Instrumentation | ☐ | |
| 1.5 Service Discovery | ☐ | |
| 1.6 Distributed Tracing | ☐ | |
| 1.7 Business Metrics | ☐ | |
| 1.8 Service Map | ☐ | |
| 1.9 Performance Impact | ☐ | |
| 1.10 Error Tracking | ☐ | |

**Overall Phase 1 Status:** ☐ Pass ☐ Fail

---

## 🔧 Phase 2: Turbonomic Testing (Future)

### Prerequisites
- [ ] Kubernetes cluster available (minikube/kind/cloud)
- [ ] Turbonomic server installed
- [ ] kubectl configured

### Test 2.1: Kubernetes Deployment
```bash
# Deploy to Kubernetes
cd turbonomic
./scripts/deploy-services.sh

# Verify pods
kubectl get pods -n resilience-demo
```

**Expected:** All pods running

### Test 2.2: Turbonomic Discovery
1. Log in to Turbonomic
2. Verify Kubernetes target is connected
3. Check if services are discovered

**Expected:** All services visible in Turbonomic

### Test 2.3: Resource Recommendations
1. Generate load on services
2. Wait for Turbonomic analysis
3. Check for recommendations

**Expected:** Resource optimization suggestions appear

### Test 2.4: Auto-Scaling
1. Trigger high load
2. Verify HPA scales pods
3. Check Turbonomic actions

**Expected:** Pods scale automatically

---

## 🎭 Phase 3: Concert Testing (Future)

### Prerequisites
- [ ] IBM Concert account
- [ ] API credentials configured
- [ ] Application topology defined

### Test 3.1: Topology Sync
```bash
cd concert
./scripts/sync-topology.sh
```

**Expected:** Application topology synced to Concert

### Test 3.2: Policy Application
1. Deploy policies
2. Verify in Concert dashboard
3. Check policy status

**Expected:** Policies active and enforced

### Test 3.3: Workflow Execution
1. Trigger a workflow
2. Monitor execution
3. Verify completion

**Expected:** Workflow completes successfully

---

## 🐛 Troubleshooting

### Instana Agent Not Connecting
```bash
# Check agent logs
cd instana
docker-compose logs -f

# Verify credentials
cat .env

# Restart agent
docker-compose restart
```

### Services Not Appearing
```bash
# Check if collector is installed
npm list @instana/collector

# Verify instrumentation
head -n 5 catalog-svc/index.js

# Check service logs
tail -f logs/catalog-svc.log
```

### No Traces Appearing
```bash
# Generate more traffic
for i in {1..10}; do
  curl http://localhost:8080/api/products
  sleep 1
done

# Wait 2 minutes
# Check Instana dashboard again
```

### Performance Issues
```bash
# Check resource usage
docker stats

# Check service health
curl http://localhost:8080/health

# Disable Instana temporarily
export INSTANA_ENABLED=false
./scripts/start-local.sh
```

---

## 📝 Test Report Template

```markdown
# Test Report - IBM Observability Integration

**Date:** YYYY-MM-DD
**Tester:** [Name]
**Environment:** [OS, Node version, Docker version]

## Phase 1: Instana
- **Status:** Pass/Fail
- **Tests Passed:** X/10
- **Issues Found:** [List]
- **Notes:** [Additional observations]

## Phase 2: Turbonomic
- **Status:** Not Tested/Pass/Fail
- **Tests Passed:** X/Y
- **Issues Found:** [List]
- **Notes:** [Additional observations]

## Phase 3: Concert
- **Status:** Not Tested/Pass/Fail
- **Tests Passed:** X/Y
- **Issues Found:** [List]
- **Notes:** [Additional observations]

## Overall Assessment
- **Recommendation:** Approve/Reject/Needs Work
- **Critical Issues:** [List]
- **Suggestions:** [List]
```

---

## ✅ Success Criteria

### Instana (Must Pass)
- ✅ All services instrumented
- ✅ Agent connects successfully
- ✅ Traces captured end-to-end
- ✅ Business metrics tracked
- ✅ <100ms performance overhead
- ✅ No service disruption

### Turbonomic (Should Pass)
- ✅ Services deploy to Kubernetes
- ✅ Turbonomic discovers services
- ✅ Resource recommendations generated
- ✅ Auto-scaling works

### Concert (Should Pass)
- ✅ Topology syncs correctly
- ✅ Policies apply successfully
- ✅ Workflows execute
- ✅ API integration works

---

## 📞 Support

**Issues?** Check:
1. [`INSTANA-QUICKSTART.md`](INSTANA-QUICKSTART.md) - Setup guide
2. [`docs/ibm-observability/`](docs/ibm-observability/) - Detailed docs
3. Service logs in `logs/` directory
4. Instana agent logs: `cd instana && docker-compose logs`

**Still stuck?** Create an issue with:
- Test that failed
- Error messages
- Environment details
- Steps to reproduce

---

**Happy Testing!** 🧪