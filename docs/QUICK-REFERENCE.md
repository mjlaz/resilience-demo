# Quick Reference Guide

## 🚀 Quick Start Commands

```bash
# Start all services
./scripts/start-local.sh

# Stop all services
./scripts/stop-local.sh

# Check service health
./scripts/health-check.sh

# Build frontend
cd frontend-ui && npm run build

# Run tests
npm test
```

## 📍 Service URLs

| Service | URL | Health Check |
|---------|-----|--------------|
| Frontend UI | http://localhost:5173 | - |
| Frontend API | http://localhost:8080 | http://localhost:8080/health |
| Payment Service | http://localhost:8081 | http://localhost:8081/health |
| Cart Service | http://localhost:8082 | http://localhost:8082/health |
| Order Service | http://localhost:8083 | http://localhost:8083/health |
| Catalog Service | http://localhost:8084 | http://localhost:8084/health |
| Batch Service | http://localhost:8085 | http://localhost:8085/health |

## 🔧 Environment Variables

```bash
# Frontend UI (.env)
VITE_API_BASE=http://localhost:8080
VITE_CATALOG_URL=http://localhost:8084
VITE_CART_URL=http://localhost:8082
NODE_ENV=development
```

## 📚 Documentation Index

| Document | Purpose |
|----------|---------|
| [NEXT-STEPS-GUIDE.md](./NEXT-STEPS-GUIDE.md) | Immediate actions after code review |
| [CODE-REVIEW-FIXES.md](./CODE-REVIEW-FIXES.md) | Detailed fix documentation |
| [IBM-OBSERVABILITY-PLAN.md](./IBM-OBSERVABILITY-PLAN.md) | Instana, Turbonomic, Concert integration |
| [LOCAL-DEMO-GUIDE.md](./LOCAL-DEMO-GUIDE.md) | Interactive shop demo guide |
| [testing-guide.md](./testing-guide.md) | Load and chaos testing |
| [deployment-guide.md](./deployment-guide.md) | Production deployment |

## 🐛 Common Issues

### Services won't start
```bash
# Check if ports are in use
lsof -i :8080-8085

# Kill processes on ports
kill -9 $(lsof -t -i:8080)

# Restart services
./scripts/start-local.sh
```

### Environment variables not working
```bash
# Verify .env file exists
ls -la frontend-ui/.env

# Restart dev server
cd frontend-ui && npm run dev
```

### Build fails
```bash
# Clean and reinstall
cd frontend-ui
rm -rf node_modules package-lock.json
npm install
npm run build
```

## 📊 Key Metrics to Monitor

- **Response Time**: < 200ms (p95)
- **Error Rate**: < 1%
- **Availability**: > 99.9%
- **Cart Operations**: Success rate > 99%
- **Checkout Success**: > 95%

## 🔍 Debugging

```bash
# View service logs
tail -f logs/catalog-svc.log
tail -f logs/cart-svc.log
tail -f logs/payment-svc.log

# Check all logs
tail -f logs/*.log

# Browser console
# Open DevTools (F12) > Console tab
```

## 🎯 Testing Scenarios

1. **Happy Path**: Browse → Add to Cart → Checkout
2. **Inventory Limit**: Try adding more than available
3. **Rapid Clicks**: Test debouncing on Add to Cart
4. **Error Handling**: Disconnect network, test error messages
5. **Cart Sync**: Add items, refresh page, verify cart persists

## 📞 Support

- **Documentation**: See docs/ directory
- **Issues**: Check logs/ directory
- **Health**: Run `./scripts/health-check.sh`