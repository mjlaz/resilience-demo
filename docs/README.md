# Resilience Demo - E-Commerce Microservices

A comprehensive demonstration application showcasing **Instana + Turbonomic + Concert** capabilities on OpenShift through a microservices-based e-commerce platform.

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

### For Demo Presenters
- **[Demo Setup Guide](docs/demo-setup-guide.md)** - Quick setup and demo scenarios (⭐ START HERE)
- **[Testing Guide](docs/testing-guide.md)** - Load testing and validation

### For Implementers
- **[Implementation Plan](docs/implementation-plan.md)** - Complete roadmap for production-grade system
- **[Deployment Guide](docs/deployment-guide.md)** - Detailed deployment instructions
- **[Architecture](docs/architecture.md)** - System architecture overview
- **[Runbook](docs/runbook.md)** - Operational procedures

## 🎭 Demo Scenarios

### Scenario 1: Normal Operations (Baseline)
```bash
# Generate normal traffic
for i in {1..10}; do
  curl http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
  sleep 2
done
```

**Show**: Healthy system, low latency, no errors

### Scenario 2: Latency Injection
```bash
# Inject 2-second latency
POD=$(oc get pod -l app=payment-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":2000,"errorRatePct":0}'

# Generate traffic to see impact
for i in {1..20}; do
  time curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"demo-'$i'","amount":99.99,"currency":"USD"}'
done

# Clear latency
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Show in Instana**: Increased response times, trace waterfall showing delay

### Scenario 3: Error Injection
```bash
# Inject 50% error rate
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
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
oc exec $POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Show in Instana**: Error rate spike, failed transactions, error traces

### Scenario 4: CPU Load & Auto-Scaling
```bash
# Start CPU-intensive batch job
BATCH_POD=$(oc get pod -l app=batch-svc -n resilience-demo -o jsonpath='{.items[0].metadata.name}')
oc exec $BATCH_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Watch CPU and scaling
watch oc top pod -n resilience-demo
watch oc get hpa -n resilience-demo

# Stop batch job
oc exec $BATCH_POD -n resilience-demo -- curl -X POST http://localhost:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

**Show in Turbonomic**: CPU spike, resource optimization recommendations

## 🔧 Fault Injection API

### Payment Service Faults

```bash
# Inject latency (milliseconds)
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":3000,"errorRatePct":0}'

# Inject errors (percentage)
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":75}'

# Inject CPU burn
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0,"cpuBurn":{"seconds":2}}'

# Clear all faults
curl -X POST http://payment-svc:8080/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

### Batch Service Load

```bash
# Start periodic CPU load
curl -X POST http://batch-svc:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Stop CPU load
curl -X POST http://batch-svc:8080/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

## 📊 Monitoring & Observability

### Instana Integration
- Distributed tracing across all services
- Custom business metrics
- Application perspectives
- Smart alerts

### Turbonomic Integration
- Resource optimization recommendations
- Auto-scaling policies
- Cost analysis
- Performance optimization

### Concert Integration
- Policy-based management
- SLO compliance
- Automated remediation
- Application topology

## 🧪 Testing

### Load Testing
```bash
# Simple load test
for i in {1..100}; do
  curl -X POST http://$FRONTEND_URL/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"load-'$i'","amount":99.99,"currency":"USD"}' &
done
wait

# Using k6 (advanced)
k6 run -e FRONTEND_URL=http://$FRONTEND_URL docs/k6-load-test.js
```

### Chaos Testing
```bash
# Delete a pod to test resilience
oc delete pod -l app=payment-svc -n resilience-demo

# Watch it recover
watch oc get pods -l app=payment-svc -n resilience-demo
```

## 🛠️ Development

### Local Development
```bash
# Install dependencies
cd frontend && npm install
cd ../cart-svc && npm install
# ... repeat for all services

# Run services locally
cd frontend && npm start  # Terminal 1
cd cart-svc && npm start  # Terminal 2
# ... etc
```

### Build Images
```bash
# Build all services
./scripts/build-all.sh

# Build specific service
docker build -t cart-svc:demo ./cart-svc
```

### Deploy Changes
```bash
# Update deployment
oc apply -f deploy/cart-svc.yaml

# Rollout restart
oc rollout restart deployment/cart-svc -n resilience-demo
```

## 🧹 Cleanup

```bash
# Delete entire project
oc delete project resilience-demo

# Or delete specific resources
oc delete -f deploy/
```

## 📋 Current Status

### ✅ Implemented
- [x] 6 microservices (frontend, cart, catalog, payment, order, batch)
- [x] Kubernetes deployments and services
- [x] Horizontal Pod Autoscaling (HPA) for cart and payment
- [x] Fault injection capabilities
- [x] Basic health checks
- [x] Trace header propagation

### 🚧 Planned Improvements
- [ ] Circuit breakers (Opossum)
- [ ] Retry logic with exponential backoff
- [ ] Structured logging (Winston)
- [ ] Prometheus metrics
- [ ] Database persistence (PostgreSQL)
- [ ] Authentication/Authorization
- [ ] Comprehensive testing suite
- [ ] CI/CD pipeline

See [Implementation Plan](docs/implementation-plan.md) for complete roadmap.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

- **Documentation**: See [docs/](docs/) directory
- **Issues**: https://github.com/your-org/resilience-demo/issues
- **Slack**: #resilience-demo

## 🎓 Learning Resources

- [Instana Documentation](https://www.ibm.com/docs/en/instana-observability)
- [Turbonomic Documentation](https://www.ibm.com/docs/en/tarm)
- [Concert Documentation](https://www.ibm.com/docs/en/concert)
- [OpenShift Documentation](https://docs.openshift.com/)
- [Microservices Patterns](https://microservices.io/patterns/)

## 📝 Version History

- **v1.0.0** (Current) - Initial demo release
  - Basic microservices architecture
  - Fault injection capabilities
  - OpenShift deployment manifests
  - Demo scenarios and documentation

---

**Ready to demo?** Start with the [Demo Setup Guide](docs/demo-setup-guide.md)! 🚀