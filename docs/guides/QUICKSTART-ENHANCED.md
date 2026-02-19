# Quick Start Guide - Enhanced Services

## Overview
This guide helps you get started with the enhanced resilience demo services that now include circuit breakers, retry logic, structured logging, and Prometheus metrics.

## What's New

### Enhanced Services
✅ **Frontend** - Circuit breakers, retry logic, structured logging, Prometheus metrics
✅ **Payment Service** - Structured logging, Prometheus metrics, enhanced fault injection
✅ **Cart Service** - Structured logging, Prometheus metrics, enhanced cart operations

### New Features
- 🔄 Circuit breakers prevent cascading failures
- 🔁 Automatic retry with exponential backoff
- 📝 Structured JSON logging with correlation IDs
- 📊 Prometheus metrics for monitoring
- 🏥 Health check endpoints
- 🎯 Business metrics tracking

## Prerequisites

- Node.js 20 LTS or higher
- npm or yarn
- Docker (optional, for containerized deployment)
- OpenShift/Kubernetes cluster (for production deployment)

## Installation

### Step 1: Install Dependencies

```bash
# Frontend
cd frontend
npm install

# Payment Service
cd ../payment-svc
npm install

# Cart Service
cd ../cart-svc
npm install

# Other services (not yet enhanced)
cd ../order-svc && npm install
cd ../catalog-svc && npm install
cd ../batch-svc && npm install
```

### Step 2: Start Services Locally

Open separate terminal windows for each service:

```bash
# Terminal 1 - Frontend (port 8080)
cd frontend
npm start

# Terminal 2 - Payment Service (port 8081)
cd payment-svc
PORT=8081 npm start

# Terminal 3 - Cart Service (port 8082)
cd cart-svc
PORT=8082 npm start

# Terminal 4 - Order Service (port 8083)
cd order-svc
PORT=8083 npm start

# Terminal 5 - Catalog Service (port 8084)
cd catalog-svc
PORT=8084 npm start

# Terminal 6 - Batch Service (port 8085)
cd batch-svc
PORT=8085 npm start
```

### Step 3: Configure Service URLs

Set environment variables for the frontend to connect to other services:

```bash
export CATALOG_URL=http://localhost:8084
export CART_URL=http://localhost:8082
export PAYMENT_URL=http://localhost:8081
export ORDER_URL=http://localhost:8083

# Then start frontend
cd frontend
npm start
```

## Testing the Enhanced Features

### 1. Test Basic Functionality

```bash
# View catalog
curl http://localhost:8080/

# Add item to cart
curl -X POST http://localhost:8082/api/v1/carts/test-cart/items \
  -H "Content-Type: application/json" \
  -d '{"productId":"p-1001","qty":2,"price":49.99}'

# Get cart
curl http://localhost:8082/api/v1/carts/test-cart

# Checkout
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"test-cart","amount":99.99,"currency":"USD"}'
```

### 2. Test Circuit Breaker

```bash
# Inject 75% error rate in payment service
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":75}'

# Generate traffic to trigger circuit breaker
for i in {1..20}; do
  curl -X POST http://localhost:8080/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"test-'$i'","amount":99.99,"currency":"USD"}'
  echo ""
done

# Check circuit breaker state
curl http://localhost:8080/health | jq '.circuitBreakers'

# Clear faults
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

### 3. Test Retry Logic

```bash
# Inject 30% error rate (should retry and succeed)
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":30}'

# Make requests - watch logs to see retries
for i in {1..10}; do
  curl -X POST http://localhost:8080/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"retry-test-'$i'","amount":99.99,"currency":"USD"}'
  echo ""
done

# Clear faults
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

### 4. Test Correlation IDs

```bash
# Make request with custom correlation ID
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -H "x-correlation-id: my-test-correlation-123" \
  -d '{"cartId":"correlation-test","amount":99.99,"currency":"USD"}'

# Check logs in all services - you should see the same correlation ID
# The correlation ID will be in the response headers too
```

### 5. View Prometheus Metrics

```bash
# Frontend metrics
curl http://localhost:8080/metrics

# Payment service metrics
curl http://localhost:8081/metrics

# Cart service metrics
curl http://localhost:8082/metrics

# Filter specific metrics
curl http://localhost:8080/metrics | grep checkout_total
curl http://localhost:8081/metrics | grep payment_authorization
curl http://localhost:8082/metrics | grep cart_operations
```

### 6. View Health Checks

```bash
# Frontend health
curl http://localhost:8080/health | jq

# Payment service health
curl http://localhost:8081/health | jq

# Cart service health
curl http://localhost:8082/health | jq
```

## Monitoring with Prometheus (Optional)

### Step 1: Install Prometheus

```bash
# macOS
brew install prometheus

# Linux
wget https://github.com/prometheus/prometheus/releases/download/v2.45.0/prometheus-2.45.0.linux-amd64.tar.gz
tar xvfz prometheus-*.tar.gz
cd prometheus-*
```

### Step 2: Configure Prometheus

Create `prometheus.yml`:

```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'frontend'
    static_configs:
      - targets: ['localhost:8080']
  
  - job_name: 'payment-svc'
    static_configs:
      - targets: ['localhost:8081']
  
  - job_name: 'cart-svc'
    static_configs:
      - targets: ['localhost:8082']
```

### Step 3: Start Prometheus

```bash
./prometheus --config.file=prometheus.yml
```

### Step 4: View Metrics

Open http://localhost:9090 and try these queries:

```promql
# Request rate
rate(http_requests_total[5m])

# Request duration p95
histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))

# Circuit breaker state
circuit_breaker_state

# Checkout success rate
rate(checkout_total{status="success"}[5m])

# Payment authorization rate
rate(payment_authorization_total[5m])

# Active carts
active_carts
```

## Monitoring with Grafana (Optional)

### Step 1: Install Grafana

```bash
# macOS
brew install grafana

# Linux
sudo apt-get install -y grafana
```

### Step 2: Start Grafana

```bash
# macOS
brew services start grafana

# Linux
sudo systemctl start grafana-server
```

### Step 3: Configure Grafana

1. Open http://localhost:3000 (default credentials: admin/admin)
2. Add Prometheus data source (http://localhost:9090)
3. Import dashboard from `docs/grafana-dashboards/` (coming soon)

## Troubleshooting

### Services Won't Start

```bash
# Check if ports are already in use
lsof -i :8080
lsof -i :8081
lsof -i :8082

# Kill processes if needed
kill -9 <PID>
```

### Dependencies Not Installing

```bash
# Clear npm cache
npm cache clean --force

# Remove node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Circuit Breaker Not Opening

```bash
# Check circuit breaker configuration
curl http://localhost:8080/health | jq '.circuitBreakers'

# Ensure error rate is high enough (>50%)
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":80}'
```

### Logs Not Showing

```bash
# Set log level to debug
LOG_LEVEL=debug npm start

# Check if winston is installed
npm list winston
```

### Metrics Not Appearing

```bash
# Check if prom-client is installed
npm list prom-client

# Verify metrics endpoint
curl http://localhost:8080/metrics

# Check Prometheus targets
# Open http://localhost:9090/targets
```

## Environment Variables

### All Services
- `PORT` - Service port (default: 8080)
- `LOG_LEVEL` - Log level: debug, info, warn, error (default: info)
- `NODE_ENV` - Environment: development, production (default: development)

### Frontend Only
- `CATALOG_URL` - Catalog service URL (default: http://catalog-svc:80)
- `CART_URL` - Cart service URL (default: http://cart-svc:80)
- `PAYMENT_URL` - Payment service URL (default: http://payment-svc:80)
- `ORDER_URL` - Order service URL (default: http://order-svc:80)

## Docker Deployment

### Build Images

```bash
# Build all images
./scripts/build-all.sh

# Or build individually
docker build -t frontend:latest ./frontend
docker build -t payment-svc:latest ./payment-svc
docker build -t cart-svc:latest ./cart-svc
```

### Run with Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'
services:
  frontend:
    build: ./frontend
    ports:
      - "8080:8080"
    environment:
      - CATALOG_URL=http://catalog-svc:8080
      - CART_URL=http://cart-svc:8080
      - PAYMENT_URL=http://payment-svc:8080
      - ORDER_URL=http://order-svc:8080
      - LOG_LEVEL=info
  
  payment-svc:
    build: ./payment-svc
    ports:
      - "8081:8080"
    environment:
      - LOG_LEVEL=info
  
  cart-svc:
    build: ./cart-svc
    ports:
      - "8082:8080"
    environment:
      - LOG_LEVEL=info
```

Start services:

```bash
docker-compose up -d
```

## OpenShift Deployment

```bash
# Deploy to OpenShift
./scripts/deploy-demo.sh

# Check deployment
oc get pods -n resilience-demo

# Get route
oc get route resilience-demo -n resilience-demo
```

## Next Steps

1. **Test the enhanced features** using the examples above
2. **Monitor metrics** in Prometheus/Grafana
3. **Review logs** to see structured logging in action
4. **Experiment with fault injection** to see resilience patterns
5. **Enhance remaining services** (order, catalog, batch)
6. **Write tests** for the enhanced services
7. **Set up CI/CD** for automated deployment

## Resources

- [Implementation Plan](./implementation-plan.md)
- [Phase 1 Summary](./phase1-implementation-summary.md)
- [Demo Setup Guide](./demo-setup-guide.md)
- [Testing Guide](./testing-guide.md)

## Support

If you encounter issues:
1. Check the logs for error messages
2. Verify all dependencies are installed
3. Ensure ports are not in use
4. Review the troubleshooting section above
5. Check the implementation summary for details

---

**Last Updated**: 2026-02-16  
**Version**: 1.0  
**Status**: Phase 1 & 2 Partially Complete