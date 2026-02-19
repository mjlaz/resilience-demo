# 🚀 Instana Quick Start Guide

Get Instana APM running in **under 10 minutes** with this automated setup.

## ✅ Prerequisites

- Node.js 20 LTS or higher
- Docker Desktop running
- IBM Instana trial account (free - get it at https://www.instana.com/trial/)

## 🎯 What This Sets Up

- ✅ Instana collector installed in all 6 services
- ✅ Custom instrumentation with business metrics
- ✅ Instana agent running in Docker
- ✅ Automatic distributed tracing
- ✅ Service map and dependency visualization
- ✅ Performance monitoring and alerts

## 📝 Step 1: Get Instana Credentials (2 minutes)

1. Visit https://www.instana.com/trial/
2. Sign up for a free trial account
3. After login, go to **Settings** → **Agents**
4. Copy your:
   - **Agent Key** (looks like: `abc123def456...`)
   - **Agent Endpoint** (looks like: `https://ingress-xxx.instana.io`)

## 🔧 Step 2: Configure Credentials (1 minute)

```bash
cd /Users/javielazaro/Desktop/resilience-demo

# Create configuration file
cp instana/.env.example instana/.env

# Edit with your credentials
nano instana/.env
# or
code instana/.env
```

Update these values in `instana/.env`:
```bash
INSTANA_AGENT_KEY=your-actual-agent-key-here
INSTANA_AGENT_ENDPOINT=https://ingress-xxx.instana.io
INSTANA_AGENT_ZONE=local-dev
```

## 🚀 Step 3: Run Automated Setup (5 minutes)

```bash
# Run the setup script
./scripts/setup-instana.sh
```

This script will:
1. Install `@instana/collector` in all services
2. Verify configuration
3. Start the Instana agent (if Docker is running)
4. Provide next steps

## 🔄 Step 4: Restart Services (1 minute)

```bash
# Stop existing services
./scripts/stop-local.sh

# Start with Instana enabled
./scripts/start-local.sh
```

All services will now report to Instana!

## 🎉 Step 5: Verify It's Working (1 minute)

### Generate Traffic
```bash
# Open the shop
open http://localhost:5173

# Or use curl
curl http://localhost:8080/api/products
```

### Check Instana Dashboard

1. Log in to your Instana dashboard
2. Go to **Infrastructure** → **Hosts**
   - You should see your local machine
3. Go to **Applications** → **Services**
   - You should see all 6 services:
     - catalog-svc
     - cart-svc
     - payment-svc
     - order-svc
     - batch-svc
     - frontend
4. Click on any service to see:
   - Request traces
   - Response times
   - Error rates
   - Service dependencies

## 📊 What You'll See in Instana

### Service Map
- Visual representation of all microservices
- Request flow between services
- Latency and error rates

### Distributed Traces
- End-to-end request tracking
- Timing breakdown by service
- Custom business metrics

### Business Metrics
- Product catalog views
- Cart operations
- Payment transactions
- Order creation
- Inventory levels

### Performance Metrics
- Response times (p50, p95, p99)
- Throughput (requests/sec)
- Error rates
- CPU and memory usage

## 🔍 Troubleshooting

### Agent Not Connecting

```bash
# Check agent logs
cd instana
docker-compose logs -f
```

**Common issues:**
- Invalid agent key → Check `instana/.env`
- Wrong endpoint URL → Verify in Instana dashboard
- Docker not running → Start Docker Desktop

### Services Not Appearing

```bash
# Verify collector is installed
cd catalog-svc
npm list @instana/collector

# Check service logs
tail -f logs/catalog-svc.log
```

**Common issues:**
- Collector not installed → Run `./scripts/setup-instana.sh`
- Services not restarted → Run `./scripts/stop-local.sh && ./scripts/start-local.sh`
- Instrumentation not loaded → Check first line of each service's index.js

### No Traces Appearing

1. **Generate traffic:**
   ```bash
   # Make some requests
   curl http://localhost:8080/api/products
   curl -X POST http://localhost:8080/checkout \
     -H "Content-Type: application/json" \
     -d '{"cartId":"test-123","amount":100,"currency":"USD"}'
   ```

2. **Wait 1-2 minutes** for data to appear in Instana

3. **Check Instana UI:**
   - Applications → Services → Select service
   - Click "Calls" tab
   - Should see HTTP requests

## 🎛️ Configuration Options

### Disable Instana (for testing)

```bash
# Set environment variable
export INSTANA_ENABLED=false

# Or in each service's start command
INSTANA_ENABLED=false node index.js
```

### Adjust Log Level

```bash
# In instana/docker-compose.yml
environment:
  - INSTANA_LOG_LEVEL=debug  # or info, warn, error
```

### Custom Service Names

Services automatically use their directory name. To customize:

```bash
# In service start command
SERVICE_NAME=my-custom-name node index.js
```

## 📚 Next Steps

### 1. Explore Instana Features

- **Create Dashboards:** Custom views for your metrics
- **Set Up Alerts:** Get notified of issues
- **Analyze Traces:** Find performance bottlenecks
- **View Service Map:** Understand dependencies

### 2. Add More Metrics

Edit service files to add custom business metrics:

```javascript
import { trackBusinessMetric, annotate } from '../shared/instana-instrumentation.js'

// Track custom metrics
trackBusinessMetric('order.value', orderAmount, {
  currency: 'USD',
  items: itemCount
})

// Add annotations
annotate('user.id', userId)
annotate('cart.total', cartTotal)
```

### 3. Production Deployment

See [`docs/ibm-observability/PHASE1-INSTANA-SETUP.md`](docs/ibm-observability/PHASE1-INSTANA-SETUP.md) for:
- Kubernetes deployment
- Production configuration
- Security best practices
- Scaling considerations

### 4. Advanced Features

- **Real User Monitoring (RUM):** Track frontend performance
- **Synthetic Monitoring:** Automated health checks
- **Custom Dashboards:** Business-specific views
- **Alert Policies:** Proactive monitoring

## 📖 Documentation

- **Main Guide:** [`docs/START-HERE.md`](docs/START-HERE.md)
- **Full Setup:** [`docs/ibm-observability/PHASE1-INSTANA-SETUP.md`](docs/ibm-observability/PHASE1-INSTANA-SETUP.md)
- **Instana Docs:** [`instana/README.md`](instana/README.md)
- **IBM Docs:** https://www.ibm.com/docs/en/instana-observability

## 🆘 Need Help?

### Quick Commands

```bash
# Check agent status
cd instana && docker-compose ps

# View agent logs
cd instana && docker-compose logs -f

# Restart agent
cd instana && docker-compose restart

# Stop agent
cd instana && docker-compose down

# Check service health
curl http://localhost:8080/health
curl http://localhost:8084/health
```

### Common Questions

**Q: Do I need to restart services after setup?**  
A: Yes, run `./scripts/stop-local.sh && ./scripts/start-local.sh`

**Q: How long until I see data in Instana?**  
A: 1-2 minutes after generating traffic

**Q: Can I use this in production?**  
A: Yes, but review the production deployment guide first

**Q: What if I don't have Docker?**  
A: You can install the Instana agent natively, see Instana docs

**Q: Is this free?**  
A: Instana trial is free for 14 days, then requires a license

## ✅ Success Checklist

- [ ] Instana trial account created
- [ ] Credentials configured in `instana/.env`
- [ ] Setup script completed successfully
- [ ] Instana agent running (`docker-compose ps`)
- [ ] All services restarted
- [ ] Traffic generated (opened shop or used curl)
- [ ] Services visible in Instana dashboard
- [ ] Traces appearing in Instana UI
- [ ] Service map showing all 6 services

## 🎊 You're Done!

Your application is now fully instrumented with Instana APM. You can:

- ✅ See real-time performance metrics
- ✅ Track distributed traces across services
- ✅ Monitor business metrics
- ✅ Detect and diagnose issues
- ✅ Optimize application performance

**Next:** Explore the Instana dashboard and try the demo scenarios in [`docs/guides/LOCAL-DEMO-GUIDE.md`](docs/guides/LOCAL-DEMO-GUIDE.md)

---

**Setup Time:** ~10 minutes  
**Last Updated:** 2026-02-19  
**Status:** Ready to use ✅