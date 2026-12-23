# Resilience Demo - E-Commerce Microservices

A five-service e-commerce system (Node.js, Express, React) built to test resilience patterns: circuit breakers, fault injection, Prometheus metrics, and horizontal pod autoscaling. Run locally on Kubernetes ([kind/minikube]). Integration guides for IBM Instana and Turbonomic are in docs/, but those integrations weren't deployed.

## 🚀 Quick Start

**New to this project?** → [`docs/START-HERE.md`](docs/START-HERE.md)

**Run the interactive shop:** → [`docs/guides/LOCAL-DEMO-GUIDE.md`](docs/guides/LOCAL-DEMO-GUIDE.md)

**Setup IBM Observability:** → [`docs/ibm-observability/`](docs/ibm-observability/)

**Complete documentation index:** → [`DOCUMENTATION-GUIDE.md`](DOCUMENTATION-GUIDE.md)

---

## 🎯 What This Demo Shows

- **Observability** with IBM Instana (distributed tracing, metrics, logs)
- **Resource Optimization** with IBM Turbonomic (auto-scaling, right-sizing)
- **Application Management** with IBM Concert (policy-based automation)
- **Resilience Patterns** (circuit breakers, retries, fault injection)
- **Kubernetes Best Practices** (health checks, HPA, resource management)

## 🏗️ Architecture

```
┌─────────────┐
│  Frontend   │ (React + Express.js API Gateway)
│   UI :5173  │
│  BFF :8080  │
└──────┬──────┘
       │
       ├──────────────┬──────────────┬──────────────┐
       │              │              │              │
   ┌───▼────┐    ┌───▼────┐    ┌───▼────┐    ┌───▼────┐
   │Catalog │    │  Cart  │    │Payment │    │ Order  │
   │ :8084  │    │ :8082  │    │ :8081  │    │ :8083  │
   └────────┘    └────────┘    └────────┘    └────────┘
                                                    
   ┌──────────┐
   │  Batch   │ (CPU Load Generator)
   │  :8085   │
   └──────────┘
```

### Services

| Service | Purpose | Port | Features |
|---------|---------|------|----------|
| **frontend-ui** | React Shop Interface | 5173 | Interactive e-commerce UI |
| **frontend** | API Gateway (BFF) | 8080 | Request routing, circuit breakers |
| **catalog-svc** | Product catalog | 8084 | Product listings, inventory |
| **cart-svc** | Shopping cart | 8082 | Cart management, HPA enabled |
| **payment-svc** | Payment processing | 8081 | Authorization, fault injection |
| **order-svc** | Order management | 8083 | Order creation, tracking |
| **batch-svc** | Background jobs | 8085 | CPU load generation |

## ⚡ 5-Minute Local Setup

```bash
# 1. Clone and install
git clone <your-repo>
cd resilience-demo
./scripts/install-all.sh

# 2. Start all services
./scripts/start-local.sh

# 3. Open the shop
open http://localhost:5173
```

## 📚 Documentation

### 🎯 Start Here
- **[START-HERE.md](docs/START-HERE.md)** - Main navigation guide for all users

### 🛍️ For Demo Presenters
- **[Local Demo Guide](docs/guides/LOCAL-DEMO-GUIDE.md)** ⭐ - Interactive shop with full UI
- **[Demo Setup Guide](docs/guides/demo-setup-guide.md)** - Presentation tips and scenarios
- **[Testing Guide](docs/guides/testing-guide.md)** - Load testing and validation

### 🔧 For Developers
- **[Quick Start Guide](docs/guides/QUICKSTART-ENHANCED.md)** - Fast developer setup
- **[Deployment Guide](docs/guides/deployment-guide.md)** - Kubernetes deployment
- **[Implementation Plan](docs/implementation-plan.md)** - Roadmap to production

### 🔍 For IBM Observability
- **[IBM Observability Overview](docs/ibm-observability/README.md)** - Integration guide
- **[Instana Setup](docs/ibm-observability/IBM-OBSERVABILITY-SETUP.md)** - Quick Instana setup
- **[Phase 1: Instana](docs/ibm-observability/PHASE1-INSTANA-SETUP.md)** - Detailed 2-week plan
- **[Instana Quick Start](instana/README.md)** - Agent setup and configuration

### ✅ Code Review
- **[Code Review Overview](docs/code-review/README.md)** - Recent fixes and improvements
- **[All Fixes Documented](docs/code-review/CODE-REVIEW-FIXES.md)** - 12 issues resolved
- **[Next Steps Guide](docs/code-review/NEXT-STEPS-GUIDE.md)** - Testing checklist

## 🎭 Quick Demo Scenarios

### Scenario 1: Normal Operations (Baseline)
```bash
# Start services and open shop
./scripts/start-local.sh
open http://localhost:5173

# Browse products, add to cart, checkout
# Show: Healthy system, low latency, no errors
```

### Scenario 2: Latency Injection (2 minutes)
```bash
# Inject 2-second latency into payment service
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":2000,"errorRatePct":0}'

# Try checkout - observe slow response
# Show in Instana: Trace waterfall showing 2s delay

# Clear latency
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

### Scenario 3: Error Injection (2 minutes)
```bash
# Inject 50% error rate
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":50}'

# Try multiple checkouts - some will fail
# Show in Instana: Error rate spike, failed transactions

# Clear errors
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

### Scenario 4: CPU Load & Auto-Scaling (3 minutes)
```bash
# Start CPU-intensive batch job
curl -X POST http://localhost:8085/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"periodic"}'

# Watch resource usage
# Show in Turbonomic: CPU spike, optimization recommendations

# Stop batch job
curl -X POST http://localhost:8085/api/v1/admin/mode \
  -H "Content-Type: application/json" \
  -d '{"mode":"idle"}'
```

## 📊 Service URLs

| Service | URL | Health Check |
|---------|-----|--------------|
| Shop UI | http://localhost:5173 | - |
| Dashboard | http://localhost:5173/dashboard | - |
| Frontend API | http://localhost:8080 | http://localhost:8080/health |
| Catalog | http://localhost:8084 | http://localhost:8084/health |
| Cart | http://localhost:8082 | http://localhost:8082/health |
| Payment | http://localhost:8081 | http://localhost:8081/health |
| Order | http://localhost:8083 | http://localhost:8083/health |
| Batch | http://localhost:8085 | http://localhost:8085/health |

## 🔧 Common Commands

```bash
# Start all services
./scripts/start-local.sh

# Stop all services
./scripts/stop-local.sh

# Build all Docker images
./scripts/build-all.sh

# Deploy to Kubernetes
./scripts/deploy-demo.sh

# Check service health
curl http://localhost:8080/health
curl http://localhost:8084/health
curl http://localhost:8082/health
curl http://localhost:8081/health
curl http://localhost:8083/health
curl http://localhost:8085/health
```

## 🧹 Cleanup

```bash
# Stop all local services
./scripts/stop-local.sh

# Delete Kubernetes deployment
oc delete project resilience-demo
# or
kubectl delete namespace resilience-demo
```

## 🆘 Troubleshooting

### Services won't start?
```bash
./scripts/stop-local.sh
./scripts/start-local.sh
tail -f logs/*.log
```

### UI not loading?
```bash
cd frontend-ui
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### Port conflicts?
```bash
# Check what's using the ports
lsof -i :8080 -i :8081 -i :8082 -i :8083 -i :8084 -i :8085 -i :5173

# Kill conflicting processes
kill -9 <PID>
```

## 📋 Project Status

### ✅ Completed
- 6 microservices with REST APIs
- Interactive React shop UI
- Kubernetes deployments and services
- Horizontal Pod Autoscaling (HPA)
- Fault injection capabilities
- Health checks and monitoring
- IBM Instana integration ready
- Comprehensive documentation

### 🚧 In Progress
- IBM Instana APM setup (Phase 1)
- IBM Turbonomic integration (Phase 2)
- IBM Concert AIOps (Phase 3)

### 📅 Planned
- Circuit breakers and retry logic
- Database persistence
- Authentication/Authorization
- CI/CD pipeline
- Advanced monitoring dashboards

See [`docs/implementation-plan.md`](docs/implementation-plan.md) for complete roadmap.

## 📖 Additional Resources

- [IBM Instana Documentation](https://www.ibm.com/docs/en/instana-observability)
- [IBM Turbonomic Documentation](https://www.ibm.com/docs/en/tarm)
- [IBM Concert Documentation](https://www.ibm.com/docs/en/concert)
- [OpenShift Documentation](https://docs.openshift.com/)
- [Kubernetes Documentation](https://kubernetes.io/docs/)

## 🤝 Contributing

Contributions welcome! Please read the [Implementation Plan](docs/implementation-plan.md) to see what needs to be done.

## 📄 License

MIT License

---

**Ready to start?** → [`docs/START-HERE.md`](docs/START-HERE.md) 🚀
