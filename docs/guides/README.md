# How-To Guides

This directory contains practical guides for running, testing, and deploying the Resilience Demo application.

## 📚 Available Guides

### 🛍️ LOCAL-DEMO-GUIDE.md (510 lines)
**Purpose:** Run the interactive e-commerce shop locally

**Best for:**
- First-time users wanting to see the app in action
- Demo presentations
- Testing the full user experience

**What you'll learn:**
- How to start all services locally
- Using the interactive shop interface
- Testing resilience patterns (circuit breakers, retries)
- Chaos testing scenarios
- Monitoring service health

**Time required:** 5 minutes to start, 30 minutes for full demo

**Quick start:**
```bash
./scripts/start-local.sh
# Open http://localhost:5173
```

---

### ⚡ QUICKSTART-ENHANCED.md
**Purpose:** Fast setup for developers

**Best for:**
- Developers new to the project
- Quick local development setup
- Understanding the architecture

**What you'll learn:**
- Project structure overview
- Quick installation steps
- Basic testing commands
- Common development workflows

**Time required:** 10 minutes

---

### 🎭 demo-setup-guide.md
**Purpose:** Prepare and deliver effective demos

**Best for:**
- Demo presenters
- Sales engineers
- Technical evangelists

**What you'll learn:**
- Demo preparation checklist
- Presentation scenarios
- Talking points for each feature
- Handling questions
- Troubleshooting during demos

**Time required:** 30 minutes to prepare

---

### 🚀 deployment-guide.md
**Purpose:** Deploy to Kubernetes

**Best for:**
- DevOps engineers
- Production deployments
- Kubernetes users

**What you'll learn:**
- Kubernetes deployment steps
- Configuration management
- Scaling and monitoring
- Production best practices

**Time required:** 1-2 hours

---

### 🧪 testing-guide.md
**Purpose:** Load testing and chaos engineering

**Best for:**
- QA engineers
- Performance testing
- Resilience validation

**What you'll learn:**
- Load testing with k6
- Chaos testing scenarios
- Performance benchmarking
- Analyzing results

**Time required:** 1 hour

---

## 🎯 Which Guide Should I Use?

### I want to see the app working
→ Start with [`LOCAL-DEMO-GUIDE.md`](LOCAL-DEMO-GUIDE.md)

### I'm a developer joining the project
→ Start with [`QUICKSTART-ENHANCED.md`](QUICKSTART-ENHANCED.md)

### I need to present a demo
→ Read [`demo-setup-guide.md`](demo-setup-guide.md)

### I need to deploy to production
→ Follow [`deployment-guide.md`](deployment-guide.md)

### I need to test performance
→ Use [`testing-guide.md`](testing-guide.md)

---

## 🚀 Quick Start Paths

### Path 1: First-Time User (30 minutes)
1. Read [`LOCAL-DEMO-GUIDE.md`](LOCAL-DEMO-GUIDE.md) - Quick Start section
2. Start services: `./scripts/start-local.sh`
3. Open shop: http://localhost:5173
4. Try the demo scenarios in the guide

### Path 2: Developer Setup (20 minutes)
1. Read [`QUICKSTART-ENHANCED.md`](QUICKSTART-ENHANCED.md)
2. Install dependencies: `./scripts/install-all.sh`
3. Start services: `./scripts/start-local.sh`
4. Run tests: `npm test` in each service directory

### Path 3: Demo Preparation (1 hour)
1. Read [`demo-setup-guide.md`](demo-setup-guide.md)
2. Follow the preparation checklist
3. Practice the demo scenarios
4. Review troubleshooting section

### Path 4: Production Deployment (2 hours)
1. Read [`deployment-guide.md`](deployment-guide.md)
2. Prepare Kubernetes cluster
3. Configure environment variables
4. Deploy services
5. Verify deployment

---

## 📋 Common Tasks

### Starting the Application
```bash
# Start all services locally
./scripts/start-local.sh

# Stop all services
./scripts/stop-local.sh

# View logs
tail -f logs/*.log
```

### Running Tests
```bash
# Unit tests (in each service)
cd catalog-svc && npm test

# Load tests
cd tests/load && k6 run k6-load-test.js

# Integration tests
cd frontend && npm test
```

### Accessing the Application
- **Shop UI:** http://localhost:5173
- **Dashboard:** http://localhost:5173/dashboard
- **Frontend API:** http://localhost:8080
- **Catalog Service:** http://localhost:8084
- **Cart Service:** http://localhost:8082
- **Payment Service:** http://localhost:8081
- **Order Service:** http://localhost:8083
- **Batch Service:** http://localhost:8085

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend UI (React)                       │
│                    http://localhost:5173                     │
│  ┌──────────────┐  ┌──────────────┐                        │
│  │     Shop     │  │  Dashboard   │                        │
│  │  Component   │  │  Component   │                        │
│  └──────────────┘  └──────────────┘                        │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                Frontend BFF (Node.js)                        │
│                http://localhost:8080                         │
│  - Request routing                                           │
│  - Circuit breakers                                          │
│  - Retry logic                                               │
└─────────────────────────────────────────────────────────────┘
         │              │              │              │
    ┌────┴────┐    ┌───┴───┐    ┌────┴────┐    ┌───┴───┐
    ▼         ▼    ▼       ▼    ▼         ▼    ▼       ▼
┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│Catalog │ │  Cart  │ │Payment │ │ Order  │ │ Batch  │
│ :8084  │ │ :8082  │ │ :8081  │ │ :8083  │ │ :8085  │
└────────┘ └────────┘ └────────┘ └────────┘ └────────┘
```

---

## 🔗 Related Documentation

### Main Documentation
- **Start Here:** [`../START-HERE.md`](../START-HERE.md)
- **Code Review:** [`../code-review/`](../code-review/)
- **IBM Observability:** [`../ibm-observability/`](../ibm-observability/)

### Technical Documentation
- **Architecture:** [`../architecture.md`](../architecture.md)
- **Implementation Plan:** [`../implementation-plan.md`](../implementation-plan.md)
- **Runbook:** [`../runbook.md`](../runbook.md)

---

## 🆘 Troubleshooting

### Services Won't Start
```bash
# Stop all services
./scripts/stop-local.sh

# Check for port conflicts
lsof -i :8080 -i :8081 -i :8082 -i :8083 -i :8084 -i :8085 -i :5173

# Kill conflicting processes
kill -9 <PID>

# Start again
./scripts/start-local.sh
```

### UI Not Loading
```bash
# Check if frontend-ui is running
curl http://localhost:5173

# Restart UI
cd frontend-ui
npm run dev
```

### API Errors
```bash
# Check service logs
tail -f logs/catalog-svc.log
tail -f logs/cart-svc.log
tail -f logs/payment-svc.log
tail -f logs/order-svc.log
tail -f logs/frontend.log

# Test individual services
curl http://localhost:8084/health
curl http://localhost:8082/health
curl http://localhost:8081/health
curl http://localhost:8083/health
```

### Performance Issues
```bash
# Check resource usage
docker stats

# Check service health
curl http://localhost:8080/health

# Run load test
cd tests/load
k6 run k6-load-test.js --vus 10 --duration 30s
```

---

## 📊 Service Health Checks

All services expose health endpoints:

```bash
# Frontend BFF
curl http://localhost:8080/health

# Catalog Service
curl http://localhost:8084/health

# Cart Service
curl http://localhost:8082/health

# Payment Service
curl http://localhost:8081/health

# Order Service
curl http://localhost:8083/health

# Batch Service
curl http://localhost:8085/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "catalog-svc",
  "timestamp": "2026-02-19T03:57:00.000Z"
}
```

---

## ✅ Next Steps

After reading the guides:

1. **Test the application:**
   - Follow [`LOCAL-DEMO-GUIDE.md`](LOCAL-DEMO-GUIDE.md)
   - Complete the demo scenarios

2. **Review code changes:**
   - See [`../code-review/NEXT-STEPS-GUIDE.md`](../code-review/NEXT-STEPS-GUIDE.md)
   - Verify all fixes

3. **Start IBM Instana integration:**
   - Read [`../ibm-observability/PHASE1-INSTANA-SETUP.md`](../ibm-observability/PHASE1-INSTANA-SETUP.md)
   - Begin Week 1 setup

---

**Last Updated:** 2026-02-19  
**Status:** All guides current and tested ✅