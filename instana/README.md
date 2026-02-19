# Instana Integration

This directory contains configuration and utilities for IBM Instana APM integration.

## Quick Start

### 1. Sign Up for Instana Trial

Visit https://www.instana.com/trial/ and sign up for a free trial account.

### 2. Configure Credentials

```bash
cd instana
cp .env.example .env
```

Edit `.env` and add your Instana credentials:
- `INSTANA_AGENT_KEY`: Your agent key from Instana dashboard
- `INSTANA_AGENT_ENDPOINT`: Your Instana endpoint URL
- `INSTANA_AGENT_ZONE`: Deployment zone (e.g., "local-dev")

### 3. Start Instana Agent

```bash
docker-compose up -d
```

Verify the agent is running:
```bash
docker-compose ps
docker-compose logs -f
```

### 4. Install Collector in Services

```bash
# Install in all services
cd ../catalog-svc && npm install @instana/collector
cd ../cart-svc && npm install @instana/collector
cd ../payment-svc && npm install @instana/collector
cd ../order-svc && npm install @instana/collector
cd ../batch-svc && npm install @instana/collector
cd ../frontend && npm install @instana/collector
```

### 5. Instrument Services

Add to the **very first line** of each service's `index.js`:

```javascript
// Must be first - before any other requires
require('@instana/collector')();

// Rest of your code...
const express = require('express');
// ...
```

### 6. Restart Services

```bash
cd ..
./scripts/stop-local.sh
./scripts/start-local.sh
```

### 7. Verify in Instana UI

1. Log in to your Instana dashboard
2. Navigate to Infrastructure → Hosts
3. You should see your local machine with the agent
4. Navigate to Applications → Services
5. You should see all 6 services appearing

## Custom Instrumentation

Use the shared helper for custom instrumentation:

```javascript
const InstanaHelper = require('../shared/instana-helper');

// Annotate spans
InstanaHelper.annotate('user.id', userId);
InstanaHelper.annotate('cart.total', cartTotal);

// Track business metrics
InstanaHelper.trackBusinessMetric('order.value', orderAmount, {
  currency: 'USD',
  items: itemCount
});

// Track operations
InstanaHelper.startOperation('checkout', { cartId, userId });
// ... do work ...
InstanaHelper.endOperation('checkout', true, { orderId });

// Mark errors
try {
  // ... code ...
} catch (error) {
  InstanaHelper.setError(error);
  throw error;
}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Instana Backend                          │
│                  (SaaS or On-Premise)                        │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ HTTPS
                              │
┌─────────────────────────────────────────────────────────────┐
│                    Instana Agent                             │
│                  (Docker Container)                          │
│  - Collects metrics from host                                │
│  - Receives traces from services                             │
│  - Forwards to Instana backend                               │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ HTTP
                              │
┌─────────────────────────────────────────────────────────────┐
│                  Node.js Services                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                  │
│  │ Frontend │  │ Catalog  │  │   Cart   │                  │
│  │  :8080   │  │  :8084   │  │  :8082   │                  │
│  └──────────┘  └──────────┘  └──────────┘                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                  │
│  │ Payment  │  │  Order   │  │  Batch   │                  │
│  │  :8081   │  │  :8083   │  │  :8085   │                  │
│  └──────────┘  └──────────┘  └──────────┘                  │
│                                                               │
│  Each service has @instana/collector installed              │
└─────────────────────────────────────────────────────────────┘
```

## What Gets Monitored

### Automatic Instrumentation
- HTTP requests/responses
- Database queries (if using supported DBs)
- External API calls
- Error rates and stack traces
- Response times and latency
- CPU and memory usage

### Custom Instrumentation
- Business metrics (order values, cart totals)
- User actions (add to cart, checkout)
- Custom operations (inventory checks, payment processing)
- Application-specific events

## Troubleshooting

### Agent Not Connecting

Check agent logs:
```bash
docker-compose logs -f
```

Common issues:
- Invalid agent key
- Wrong endpoint URL
- Network connectivity issues
- Firewall blocking outbound HTTPS

### Services Not Appearing

1. Verify `@instana/collector` is installed:
```bash
cd catalog-svc && npm list @instana/collector
```

2. Verify instrumentation is first line:
```bash
head -n 5 catalog-svc/index.js
```

3. Check service logs:
```bash
tail -f logs/catalog-svc.log
```

4. Restart services:
```bash
./scripts/stop-local.sh && ./scripts/start-local.sh
```

### No Traces Appearing

1. Generate traffic:
```bash
# Open shop and make purchases
open http://localhost:5173

# Or use curl
curl http://localhost:8080/api/products
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"test-123","amount":100,"currency":"USD"}'
```

2. Wait 1-2 minutes for data to appear in Instana

3. Check Instana UI:
   - Applications → Services → Select service
   - Click on "Calls" tab
   - Should see HTTP requests

## Configuration Options

### Agent Configuration

Edit `docker-compose.yml` to customize:

```yaml
environment:
  # Required
  - INSTANA_AGENT_KEY=${INSTANA_AGENT_KEY}
  - INSTANA_AGENT_ENDPOINT=${INSTANA_AGENT_ENDPOINT}
  
  # Optional
  - INSTANA_AGENT_ZONE=${INSTANA_AGENT_ZONE:-local-dev}
  - INSTANA_AGENT_TAGS=env:local,app:resilience-demo
  
  # Advanced
  - INSTANA_AGENT_MODE=APM  # APM or INFRASTRUCTURE
  - INSTANA_LOG_LEVEL=info  # debug, info, warn, error
```

### Collector Configuration

In service code:

```javascript
require('@instana/collector')({
  tracing: {
    enabled: true,
    stackTraceLength: 10
  },
  metrics: {
    transmissionDelay: 1000  // ms
  }
});
```

## Next Steps

After Instana is working:

1. **Create Custom Dashboards**
   - Service health overview
   - Business metrics (orders, revenue)
   - Error rates and patterns

2. **Set Up Alerts**
   - High error rates
   - Slow response times
   - Service unavailability

3. **Analyze Traces**
   - Identify slow operations
   - Find bottlenecks
   - Optimize critical paths

4. **Proceed to Phase 2**
   - See `docs/PHASE1-INSTANA-SETUP.md` for detailed guide
   - Move to Turbonomic integration (Phase 2)

## Resources

- [Instana Documentation](https://www.ibm.com/docs/en/instana-observability)
- [Node.js Collector](https://www.ibm.com/docs/en/instana-observability/current?topic=technologies-monitoring-nodejs)
- [Custom Instrumentation](https://www.ibm.com/docs/en/instana-observability/current?topic=nodejs-custom-instrumentation)
- [Phase 1 Setup Guide](../docs/PHASE1-INSTANA-SETUP.md)