# Local Demo Guide - Interactive E-Commerce Shop

## 🎯 Overview

This guide shows you how to run and demonstrate the Resilience Demo application locally with an interactive e-commerce shop interface. The demo showcases microservices resilience patterns including circuit breakers, retries, fault injection, and distributed tracing.

## 🚀 Quick Start

### Prerequisites
- Node.js 20 LTS or higher
- npm or yarn
- macOS, Linux, or Windows with bash

### Start the Demo

```bash
cd /Users/javielazaro/Desktop/resilience-demo

# Start all services (backend + UI)
./scripts/start-local.sh
```

Wait for all services to start (about 10-15 seconds), then open your browser.

### Access the Application

**Main Shop Interface:**
- URL: http://localhost:3000
- Interactive e-commerce shop with products, cart, and checkout

**Service Dashboard:**
- URL: http://localhost:3000/dashboard
- Real-time health monitoring of all microservices

## 🛍️ Using the E-Commerce Shop

### 1. Browse Products

When you open http://localhost:3000, you'll see:
- 6 featured products (Laptop, Mouse, Keyboard, Monitor, USB Hub, Webcam)
- Product cards with name, price, category, and stock count
- Beautiful gradient backgrounds for each product

### 2. Add Items to Cart

- Click **"Add to Cart"** button on any product
- You'll see a success notification
- The floating cart button (bottom right) shows item count
- Add multiple items or increase quantities

### 3. View Your Cart

- Click the **floating cart button** (bottom right corner)
- Cart sidebar slides in from the right
- See all items with:
  - Product name and price
  - Quantity controls (+/- buttons)
  - Remove button (trash icon)
  - Running total

### 4. Checkout Process

- Click **"Checkout"** button in the cart
- The system will:
  1. Authorize payment via Payment Service
  2. Create order via Order Service
  3. Show success modal with Order ID and Auth ID
- If successful, cart is cleared automatically

### 5. Order Confirmation

After successful checkout, you'll see:
- ✅ Success modal with green checkmark
- Order ID (e.g., `9aa02924-debd-4cd1-82f0-3b038063ba2b`)
- Authorization ID from payment service
- Total amount charged
- Number of items ordered

Click **"Continue Shopping"** to place more orders.

## 📊 Using the Service Dashboard

### Access Dashboard

Click **"Dashboard"** button in the top navigation or go to http://localhost:3000/dashboard

### Dashboard Features

**System Stats (Top Row):**
- Services Online: Shows healthy/total services ratio
- Requests/sec: Simulated request rate
- System Uptime: How long services have been running
- Error Rate: Current error percentage

**Service Health Cards:**
Each of the 6 microservices shows:
- Service name and port
- Health status (Healthy/Down badge)
- Current latency in milliseconds
- Uptime duration
- Circuit breaker states (for Frontend service)

**Real-Time Updates:**
- Dashboard refreshes every 2 seconds
- Toast notifications when services go down/recover
- Visual indicators change based on health

## 🧪 Demo Scenarios

### Scenario 1: Normal Operation (2 minutes)

**What to Show:**
1. Open shop at http://localhost:3000
2. Add 3-4 products to cart
3. Open cart sidebar
4. Complete checkout
5. Show order confirmation with IDs
6. Switch to Dashboard to show all services healthy

**Key Points:**
- Smooth user experience
- Fast checkout (< 1 second)
- All services green and healthy
- Circuit breakers in "closed" state

### Scenario 2: Fault Injection - Error Rate (5 minutes)

**Setup:**
```bash
# Inject 75% error rate in payment service
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":75}'
```

**What to Show:**
1. Try to checkout multiple times in the shop
2. Some checkouts will fail with error messages
3. Switch to Dashboard - watch circuit breaker open
4. Circuit breaker state changes from "closed" to "open"
5. After circuit opens, checkouts fail immediately (fallback)

**Clear Faults:**
```bash
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Key Points:**
- Circuit breaker protects system from cascading failures
- Fallback provides graceful degradation
- Dashboard shows real-time circuit breaker state
- System recovers automatically when errors stop

### Scenario 3: Latency Injection (3 minutes)

**Setup:**
```bash
# Add 3-second delay to payment service
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":3000,"errorRatePct":0}'
```

**What to Show:**
1. Try checkout in the shop
2. Notice the "Processing..." state lasts longer
3. Checkout still succeeds (retry logic handles it)
4. Check logs to see retry attempts
5. Dashboard shows increased latency

**Clear Faults:**
```bash
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Key Points:**
- Retry logic with exponential backoff
- System tolerates temporary slowdowns
- User sees loading state but gets result
- Resilience patterns prevent timeout failures

### Scenario 4: Service Recovery (3 minutes)

**Setup:**
```bash
# Kill payment service
lsof -ti:8081 | xargs kill -9
```

**What to Show:**
1. Dashboard immediately shows Payment service as "Down"
2. Try checkout - fails with service unavailable message
3. Circuit breaker opens after threshold
4. Restart payment service:
   ```bash
   cd payment-svc && PORT=8081 node index.js &
   ```
5. Dashboard shows service recovery
6. Circuit breaker closes after successful requests
7. Checkout works again

**Key Points:**
- Real-time health monitoring
- Automatic failure detection
- Self-healing when service recovers
- No manual intervention needed

## 🔍 Monitoring & Observability

### View Logs

```bash
# Frontend logs
tail -f logs/frontend.log

# Payment service logs
tail -f logs/payment-svc.log

# All services
tail -f logs/*.log
```

### Check Health Endpoints

```bash
# Frontend health (includes circuit breaker stats)
curl http://localhost:8080/health | jq

# Payment service health
curl http://localhost:8081/health | jq

# Cart service health
curl http://localhost:8082/health | jq
```

### View Metrics (Prometheus Format)

```bash
# Frontend metrics
curl http://localhost:8080/metrics

# Payment service metrics
curl http://localhost:8081/metrics

# Filter specific metrics
curl http://localhost:8080/metrics | grep checkout_total
curl http://localhost:8081/metrics | grep payment_authorization
```

### Key Metrics to Watch

**Business Metrics:**
- `checkout_total{status="success"}` - Successful checkouts
- `checkout_total{status="payment_failed"}` - Payment failures
- `checkout_total{status="order_failed"}` - Order failures
- `checkout_duration_seconds` - Checkout latency

**Resilience Metrics:**
- `circuit_breaker_state` - Circuit breaker status (0=closed, 1=open, 2=half-open)
- `circuit_breaker_failures_total` - Circuit breaker activations
- `retry_attempts_total` - Retry attempts and success rate

**HTTP Metrics:**
- `http_requests_total` - Total HTTP requests
- `http_request_duration_seconds` - Request latency histogram

## 🎭 Presentation Tips

### For Technical Audiences

1. **Start with Architecture:**
   - Show the 6 microservices
   - Explain the API Gateway pattern (Frontend)
   - Discuss service communication

2. **Demonstrate Resilience Patterns:**
   - Circuit breakers preventing cascading failures
   - Retry logic with exponential backoff
   - Graceful degradation with fallbacks

3. **Show Observability:**
   - Structured logging with correlation IDs
   - Prometheus metrics
   - Health check endpoints
   - Real-time dashboard

4. **Live Fault Injection:**
   - Inject errors and show recovery
   - Demonstrate circuit breaker behavior
   - Show retry attempts in logs

### For Business Audiences

1. **Start with User Experience:**
   - Show the shop interface
   - Complete a successful purchase
   - Emphasize smooth experience

2. **Demonstrate Reliability:**
   - Inject faults behind the scenes
   - Show system continues working
   - Explain how it prevents downtime

3. **Show Monitoring:**
   - Dashboard with service health
   - Real-time status updates
   - Automatic recovery

4. **Business Value:**
   - Reduced downtime = more revenue
   - Better customer experience
   - Faster problem detection

## 🛑 Stopping the Demo

### Stop All Services

```bash
cd /Users/javielazaro/Desktop/resilience-demo
./scripts/stop-local.sh
```

This will:
- Stop all 6 backend services
- Stop the frontend UI
- Clean up PID files
- Free all ports

### Verify Services Stopped

```bash
# Check if any services still running
lsof -i :8080 -i :8081 -i :8082 -i :8083 -i :8084 -i :8085 -i :3000
```

Should return empty if all stopped.

## 🔧 Troubleshooting

### Services Won't Start

**Problem:** Port already in use
```bash
# Find and kill process on port
lsof -ti:8080 | xargs kill -9
```

**Problem:** Dependencies not installed
```bash
# Reinstall dependencies
cd frontend-ui && npm install
cd ../frontend && npm install
cd ../payment-svc && npm install
# ... repeat for other services
```

### UI Not Loading

**Check if UI is running:**
```bash
lsof -i :3000
```

**Check UI logs:**
```bash
cat logs/frontend-ui.log
```

**Restart UI:**
```bash
cd frontend-ui
npm run dev
```

### Checkout Fails

**Check backend services:**
```bash
curl http://localhost:8080/health
curl http://localhost:8081/health
curl http://localhost:8082/health
curl http://localhost:8083/health
```

**Check for injected faults:**
```bash
# Clear all faults
curl -X POST http://localhost:8081/api/v1/admin/faults \
  -H "Content-Type: application/json" \
  -d '{"latencyMs":0,"errorRatePct":0}'
```

**Check logs:**
```bash
tail -f logs/frontend.log
tail -f logs/payment-svc.log
tail -f logs/order-svc.log
```

### Dashboard Shows Services Down

**Verify services are running:**
```bash
lsof -i :8080 -i :8081 -i :8082 -i :8083 -i :8084 -i :8085 | grep LISTEN
```

**Restart specific service:**
```bash
# Example: restart payment service
cd payment-svc
PORT=8081 node index.js > ../logs/payment-svc.log 2>&1 &
```

## 📚 Additional Resources

### Documentation
- [Implementation Plan](./implementation-plan.md) - Full roadmap
- [Phase 1 Summary](./phase1-implementation-summary.md) - What's implemented
- [Testing Guide](./testing-guide.md) - Load testing and validation
- [Demo Setup Guide](./demo-setup-guide.md) - OpenShift deployment

### API Documentation

**Frontend API (Port 8080):**
- `GET /` - Product catalog (HTML)
- `POST /checkout` - Process checkout
- `GET /health` - Health check with circuit breaker stats
- `GET /metrics` - Prometheus metrics

**Payment Service (Port 8081):**
- `POST /api/v1/payments/authorize` - Authorize payment
- `POST /api/v1/admin/faults` - Inject faults (latency/errors)
- `GET /health` - Health check
- `GET /metrics` - Prometheus metrics

**Cart Service (Port 8082):**
- `GET /api/v1/carts/:cartId` - Get cart
- `POST /api/v1/carts/:cartId/items` - Add item to cart
- `DELETE /api/v1/carts/:cartId` - Clear cart
- `GET /health` - Health check
- `GET /metrics` - Prometheus metrics

**Order Service (Port 8083):**
- `POST /api/v1/orders` - Create order
- `GET /api/v1/orders/:orderId` - Get order
- `GET /health` - Health check

**Catalog Service (Port 8084):**
- `GET /api/v1/products` - List products
- `GET /api/v1/products/:productId` - Get product
- `GET /health` - Health check

**Batch Service (Port 8085):**
- `POST /api/v1/admin/mode` - Set CPU load mode (idle/periodic)
- `GET /health` - Health check

## 🎓 Learning Objectives

After completing this demo, you should understand:

1. **Microservices Architecture:**
   - Service decomposition
   - API Gateway pattern
   - Service-to-service communication

2. **Resilience Patterns:**
   - Circuit breakers
   - Retry logic with exponential backoff
   - Fallback mechanisms
   - Timeout handling

3. **Observability:**
   - Structured logging
   - Distributed tracing with correlation IDs
   - Metrics collection (Prometheus)
   - Health checks

4. **Fault Injection:**
   - Testing resilience
   - Chaos engineering principles
   - Failure scenario simulation

5. **User Experience:**
   - Graceful degradation
   - Loading states
   - Error handling
   - Real-time feedback

## 🤝 Contributing

To enhance the demo:
1. Add more products to catalog service
2. Implement cart persistence
3. Add authentication
4. Create more fault injection scenarios
5. Add integration tests

## 📄 License

MIT License

---

**Last Updated:** 2026-02-19  
**Version:** 1.0  
**Status:** Production Ready ✅