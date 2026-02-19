# Resilience Demo - E-Commerce Microservices

A comprehensive demonstration application showcasing **Instana + Turbonomic + Concert** capabilities on OpenShift through a microservices-based e-commerce platform.
## 🚀 Quick Start

**New to this project?** Start here: [`docs/START-HERE.md`](docs/START-HERE.md)

**Want to see it in action?** Run the interactive shop: [`docs/guides/LOCAL-DEMO-GUIDE.md`](docs/guides/LOCAL-DEMO-GUIDE.md)

**Ready for IBM Observability?** Setup & testing: [`IBM-OBSERVABILITY-SETUP.md`](IBM-OBSERVABILITY-SETUP.md) ⭐⭐⭐

**Looking for specific documentation?** See: [`DOCUMENTATION-INDEX.md`](DOCUMENTATION-INDEX.md)

---


## 🎯 Purpose

This demo demonstrates:
- **Observability** with Instana (distributed tracing, metrics, logs)
- **Resource Optimization** with Turbonomic (auto-scaling, right-sizing)
- **Application Management** with Concert (policy-based automation)
- **Resilience Patterns** (circuit breakers, retries, fault injection)
- **Kubernetes Best Practices** (health checks, HPA, resource management)

## 🏗️ Architecture

```
┌─────────────┐
│  Frontend   │ (Express.js API Gateway)
└──────┬──────┘
       │
       ├──────────────┬──────────────┬──────────────┐
       │              │              │              │
   ┌───▼────┐    ┌───▼────┐    ┌───▼────┐    ┌───▼────┐
   │Catalog │    │  Cart  │    │Payment │    │ Order  │
   │  Svc   │    │  Svc   │    │  Svc   │    │  Svc   │
   └────────┘    └────────┘    └────────┘    └────────┘
                                                    
   ┌──────────┐
   │  Batch   │ (CPU Load Generator)
   │   Svc    │
   └──────────┘
```

### Services

| Service | Purpose | Port | Features |
|---------|---------|------|----------|
| **frontend** | Web UI & API Gateway | 8080 | Aggregates all services |
| **catalog-svc** | Product catalog | 8080 | Product listings |
| **cart-svc** | Shopping cart | 8080 | Cart management, HPA enabled |
| **payment-svc** | Payment processing | 8080 | Authorization, fault injection |
| **order-svc** | Order management | 8080 | Order creation |
| **batch-svc** | Background jobs | 8080 | CPU load generation |

## 🚀 Quick Start (5 minutes)

### Prerequisites
- OpenShift cluster access
- `oc` CLI installed
- Docker installed

### Deploy the Demo

```bash
# 1. Clone repository
git clone https://github.com/your-org/resilience-demo.git
cd resilience-demo

# 2. Build images
./scripts/build-all.sh

# 3. Deploy to OpenShift
./scripts/deploy-demo.sh

# 4. Get the URL
oc get route resilience-demo -n resilience-demo
```

### Test the Application

```bash
# Get frontend URL
FRONTEND_URL=$(oc get route resilience-demo -n resilience-demo -o jsonpath='{.spec.host}')

# View products
curl http://$FRONTEND_URL/

# Complete a checkout
curl -X POST http://$FRONTEND_URL/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"demo-cart","amount":99.99,"currency":"USD"}'
```

## 📚 Documentation

### 🎭 For Demo Presenters (START HERE)
- **[Local Demo Guide](docs/LOCAL-DEMO-GUIDE.md)** ⭐⭐⭐ - **NEW!** Interactive shop with full UI - Best for demos!
- **[Demo Setup Guide](docs/demo-setup-guide.md)** ⭐ - Quick setup, demo scenarios, and presentation tips
- **[Testing Guide](docs/testing-guide.md)** - Load testing, chaos testing, and validation

### 🛠️ For Implementers
- **[Implementation Plan](docs/implementation-plan.md)** - Complete roadmap to production-grade system
- **[Deployment Guide](docs/deployment-guide.md)** - Detailed deployment instructions
- **[Architecture](docs/architecture.md)** - System architecture overview
- **[Runbook](docs/runbook.md)** - Operational procedures

## 🎭 Quick Demo Scenarios

### Scenario 1: Latency Injection (2 minutes)
```bash
# Inject 2-second latency into payment service
POD=$(oc get pod -l app=payment-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":2000,"errorRatePct":0}'

# Generate traffic and observe impact
for i in {1..10}; do
  time curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
done

# Clear latency
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Show in Instana**: Trace waterfall showing 2s delay in payment service

### Scenario 2: Error Injection (2 minutes)
```bash
# Inject 50% error rate
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":50}'

# Generate traffic
for i in {1..20}; do
  curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
done

# Clear errors
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Show in Instana**: Error rate spike, failed transactions, error traces

### Scenario 3: CPU Load & Auto-Scaling (3 minutes)
```bash
# Start CPU-intensive batch job
BATCH_POD=$(oc get pod -l app=batch-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')
oc exec $BATCH_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Watch CPU and HPA
watch oc top pod -n resilience-demo
watch oc get hpa -n resilience-demo

# Stop batch job
oc exec $BATCH_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

**Show in Turbonomic**: CPU spike detection, resource optimization recommendations

## 🔧 Fault Injection API

### Payment Service
```bash
# Latency (milliseconds)
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":3000,"errorRatePct":0}'

# Errors (percentage)
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":75}'

# Clear faults
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

### Batch Service
```bash
# Start CPU load
curl -X POST http://batch-svc:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Stop CPU load
curl -X POST http://batch-svc:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

## 📊 What to Show in Each Tool

### Instana
- ✅ Service map with all microservices
- ✅ End-to-end trace waterfall
- ✅ Response time distribution (p50, p95, p99)
- ✅ Error rate and error traces
- ✅ Infrastructure metrics (CPU, memory, network)

### Turbonomic
- ✅ Resource utilization vs. allocation
- ✅ Right-sizing recommendations
- ✅ Auto-scaling actions
- ✅ Cost optimization opportunities
- ✅ Performance impact analysis

### Concert
- ✅ Application topology
- ✅ Policy-based management
- ✅ SLO compliance
- ✅ Automated remediation workflows

## 🧹 Cleanup

```bash
# Delete entire demo
oc delete project resilience-demo

# Or reset to clean state
./scripts/deploy-demo.sh
```

## 📋 Project Status

### ✅ Current Features
- 6 microservices with REST APIs
- Kubernetes deployments and services
- Horizontal Pod Autoscaling (HPA)
- Fault injection capabilities
- Basic health checks
- Trace header propagation

### 🚧 Planned Enhancements
See [Implementation Plan](docs/implementation-plan.md) for the complete roadmap:
- Circuit breakers and retry logic
- Structured logging and metrics
- Database persistence
- Authentication/Authorization
- Comprehensive testing
- CI/CD pipeline

## 🆘 Troubleshooting

### Pods not starting?
```bash
oc get pods -n resilience-demo
oc describe pod <pod-name> -n resilience-demo
oc logs <pod-name> -n resilience-demo
```

### Services not responding?
```bash
oc get svc -n resilience-demo
oc get endpoints -n resilience-demo
oc port-forward svc/frontend 8080:80 -n resilience-demo
```

### Need to reset?
```bash
# Clear all faults
for pod in $(oc get pods -l app=payment-svc -n resilience-demo -o name); do
  oc exec $pod -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
    -H "Content-Type: application/json" \
    -d '{"latencyMs":0,"errorRatePct":0}'
done

# Restart all services
oc rollout restart deployment -n resilience-demo
```

## 📖 Additional Resources

- [Instana Documentation](https://www.ibm.com/docs/en/instana-observability)
- [Turbonomic Documentation](https://www.ibm.com/docs/en/tarm)
- [Concert Documentation](https://www.ibm.com/docs/en/concert)
- [OpenShift Documentation](https://docs.openshift.com/)

## 🤝 Contributing

Contributions welcome! Please read the [Implementation Plan](docs/implementation-plan.md) to see what needs to be done.

## 📄 License

MIT License

---

**Ready to demo?** Start with the [Demo Setup Guide](docs/demo-setup-guide.md)! 🚀