# Phase 1: IBM Instana Setup - Getting Started

## 🎯 Objective
Set up IBM Instana for Application Performance Monitoring (APM) and distributed tracing across all microservices.

**Timeline:** Week 1-2  
**Effort:** 16-20 hours  
**Prerequisites:** IBM Instana trial account or license

---

## 📋 Checklist

### Week 1: Foundation
- [ ] Day 1: Sign up for Instana trial
- [ ] Day 2: Install Instana agent
- [ ] Day 3: Instrument Node.js services
- [ ] Day 4: Configure basic tracing
- [ ] Day 5: Set up dashboards

### Week 2: Advanced Configuration
- [ ] Day 6-7: Add custom instrumentation
- [ ] Day 8-9: Configure alerts
- [ ] Day 10: Test and validate

---

## Step 1: Get Instana Trial Account (30 minutes)

### Sign Up
1. Visit https://www.instana.com/trial/
2. Fill out the trial form
3. Select "SaaS" deployment
4. Choose your region (closest to your location)
5. Verify your email

### Get Your Credentials
After signup, you'll receive:
- **Agent Key**: Used by Instana agent to authenticate
- **Endpoint**: Your Instana backend URL (e.g., `ingress-red-saas.instana.io`)
- **EUM Key**: For End User Monitoring (frontend)

**Save these credentials securely!**

---

## Step 2: Install Instana Agent (1 hour)

### Option A: Docker (Recommended for Local Development)

Create `instana/docker-compose.yml`:
```yaml
version: '3.8'

services:
  instana-agent:
    image: icr.io/instana/agent:latest
    container_name: instana-agent
    privileged: true
    pid: host
    network_mode: host
    volumes:
      - /var/run:/var/run
      - /run:/run
      - /dev:/dev:ro
      - /sys:/sys:ro
      - /var/log:/var/log:ro
    environment:
      - INSTANA_AGENT_KEY=${INSTANA_AGENT_KEY}
      - INSTANA_AGENT_ENDPOINT=${INSTANA_AGENT_ENDPOINT}
      - INSTANA_AGENT_ENDPOINT_PORT=443
      - INSTANA_AGENT_ZONE=resilience-demo-local
      - INSTANA_AGENT_TAGS=env=development,project=resilience-demo
    restart: unless-stopped
```

Create `instana/.env`:
```bash
# Replace with your actual credentials
INSTANA_AGENT_KEY=your-agent-key-here
INSTANA_AGENT_ENDPOINT=ingress-red-saas.instana.io
```

Start the agent:
```bash
cd instana
docker-compose up -d

# Verify agent is running
docker logs instana-agent

# You should see: "Instana Agent successfully connected"
```

### Option B: Kubernetes (For Production)

Create `instana/k8s-agent.yaml`:
```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: instana-agent
---
apiVersion: v1
kind: Secret
metadata:
  name: instana-agent
  namespace: instana-agent
type: Opaque
stringData:
  key: "YOUR_AGENT_KEY_HERE"
---
apiVersion: v1
kind: ServiceAccount
metadata:
  name: instana-agent
  namespace: instana-agent
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: instana-agent
rules:
- apiGroups: [""]
  resources:
    - pods
    - nodes
    - services
    - endpoints
    - namespaces
  verbs: ["get", "list", "watch"]
- apiGroups: ["apps"]
  resources:
    - deployments
    - replicasets
    - daemonsets
    - statefulsets
  verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: instana-agent
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: instana-agent
subjects:
- kind: ServiceAccount
  name: instana-agent
  namespace: instana-agent
---
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: instana-agent
  namespace: instana-agent
spec:
  selector:
    matchLabels:
      app: instana-agent
  template:
    metadata:
      labels:
        app: instana-agent
    spec:
      serviceAccountName: instana-agent
      hostNetwork: true
      hostPID: true
      containers:
      - name: instana-agent
        image: icr.io/instana/agent:latest
        env:
        - name: INSTANA_AGENT_KEY
          valueFrom:
            secretKeyRef:
              name: instana-agent
              key: key
        - name: INSTANA_AGENT_ENDPOINT
          value: "ingress-red-saas.instana.io"
        - name: INSTANA_AGENT_ENDPOINT_PORT
          value: "443"
        - name: INSTANA_AGENT_ZONE
          value: "resilience-demo"
        volumeMounts:
        - name: dev
          mountPath: /dev
        - name: run
          mountPath: /run
        - name: var-run
          mountPath: /var/run
        - name: sys
          mountPath: /sys
        - name: var-log
          mountPath: /var/log
        securityContext:
          privileged: true
      volumes:
      - name: dev
        hostPath:
          path: /dev
      - name: run
        hostPath:
          path: /run
      - name: var-run
        hostPath:
          path: /var/run
      - name: sys
        hostPath:
          path: /sys
      - name: var-log
        hostPath:
          path: /var/log
```

Deploy:
```bash
# Update the agent key in the file first
kubectl apply -f instana/k8s-agent.yaml

# Verify
kubectl get pods -n instana-agent
kubectl logs -n instana-agent -l app=instana-agent
```

---

## Step 3: Instrument Node.js Services (2 hours)

### Install Instana Collector

```bash
# Install for all services
npm install --save @instana/collector

# Or install individually
cd catalog-svc && npm install --save @instana/collector
cd ../cart-svc && npm install --save @instana/collector
cd ../payment-svc && npm install --save @instana/collector
cd ../order-svc && npm install --save @instana/collector
cd ../batch-svc && npm install --save @instana/collector
cd ../frontend && npm install --save @instana/collector
```

### Create Instana Configuration

Create `instana/instana-config.js`:
```javascript
module.exports = {
  tracing: {
    enabled: true,
    automaticTracingEnabled: true,
    stackTraceLength: 10,
    disabledTracers: [], // Disable specific tracers if needed
  },
  metrics: {
    transmissionDelay: 1000, // Send metrics every second
  },
  serviceName: process.env.SERVICE_NAME || 'unknown-service',
  agentHost: process.env.INSTANA_AGENT_HOST || 'localhost',
  agentPort: process.env.INSTANA_AGENT_PORT || 42699,
  level: process.env.LOG_LEVEL || 'info'
};
```

### Update Each Service

**For catalog-svc/index.js:**
```javascript
// Add at the VERY TOP (before any other imports)
require('@instana/collector')({
  serviceName: 'catalog-svc',
  tracing: {
    enabled: true,
    automaticTracingEnabled: true
  }
});

// Rest of your imports
import express from 'express'
import cors from 'cors'
// ... etc
```

**For cart-svc/index.js:**
```javascript
require('@instana/collector')({
  serviceName: 'cart-svc',
  tracing: {
    enabled: true,
    automaticTracingEnabled: true
  }
});

import express from 'express'
// ... rest of code
```

**Repeat for all services:**
- payment-svc/index.js → serviceName: 'payment-svc'
- order-svc/index.js → serviceName: 'order-svc'
- batch-svc/index.js → serviceName: 'batch-svc'
- frontend/server.js → serviceName: 'frontend-api'

### Update package.json Scripts

Add environment variables to start scripts:
```json
{
  "scripts": {
    "start": "node index.js",
    "start:instana": "INSTANA_AGENT_HOST=localhost INSTANA_AGENT_PORT=42699 node index.js"
  }
}
```

---

## Step 4: Add Custom Instrumentation (3 hours)

### Create Instrumentation Helper

Create `shared/instana-helper.js`:
```javascript
let instana;

try {
  instana = require('@instana/collector');
} catch (e) {
  console.warn('Instana collector not available');
  instana = null;
}

class InstanaHelper {
  static annotate(key, value) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.annotate(key, value);
      }
    } catch (e) {
      console.warn('Failed to annotate span:', e.message);
    }
  }

  static setError(error) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.setError(error);
      }
    } catch (e) {
      console.warn('Failed to set error:', e.message);
    }
  }

  static trackBusinessMetric(name, value, tags = {}) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.annotate(`business.${name}`, value);
        Object.entries(tags).forEach(([key, val]) => {
          span.annotate(`business.${name}.${key}`, val);
        });
      }
    } catch (e) {
      console.warn('Failed to track business metric:', e.message);
    }
  }
}

module.exports = InstanaHelper;
```

### Instrument Catalog Service

Update `catalog-svc/index.js`:
```javascript
const InstanaHelper = require('../shared/instana-helper');

// Get all products
app.get('/api/v1/products', (req, res) => {
  InstanaHelper.annotate('catalog.operation', 'fetch-products');
  InstanaHelper.annotate('catalog.correlationId', req.correlationId);
  
  logger.info('Fetching product catalog', {
    correlationId: req.correlationId
  })
  
  try {
    const productList = Array.from(products.values())
    productViewsTotal.inc()
    
    InstanaHelper.annotate('catalog.productCount', productList.length);
    InstanaHelper.trackBusinessMetric('products.fetched', productList.length);
    
    res.json(productList)
  } catch (error) {
    InstanaHelper.setError(error);
    logger.error('Error fetching products', {
      correlationId: req.correlationId,
      error: error.message
    })
    res.status(500).json({ error: 'Failed to fetch products' })
  }
})

// Get product by ID
app.get('/api/v1/products/:id', (req, res) => {
  const { id } = req.params
  InstanaHelper.annotate('catalog.operation', 'fetch-product-by-id');
  InstanaHelper.annotate('catalog.productId', id);
  
  logger.info('Fetching product', {
    correlationId: req.correlationId,
    productId: id
  })
  
  const product = products.get(id)
  
  if (!product) {
    InstanaHelper.annotate('catalog.result', 'not-found');
    logger.warn('Product not found', {
      correlationId: req.correlationId,
      productId: id
    })
    return res.status(404).json({ error: 'Product not found' })
  }
  
  InstanaHelper.annotate('catalog.result', 'success');
  InstanaHelper.trackBusinessMetric('product.viewed', 1, { productId: id });
  
  res.json(product)
})
```

### Instrument Cart Service

Update `cart-svc/index.js`:
```javascript
const InstanaHelper = require('../shared/instana-helper');

// Add item to cart
app.post('/api/v1/carts/:cartId/items', (req, res) => {
  const { cartId } = req.params
  const { productId, qty, price } = req.body
  
  InstanaHelper.annotate('cart.operation', 'add-item');
  InstanaHelper.annotate('cart.cartId', cartId);
  InstanaHelper.annotate('cart.productId', productId);
  InstanaHelper.annotate('cart.quantity', qty);
  
  logger.info('Adding item to cart', {
    correlationId: req.correlationId,
    cartId,
    productId,
    qty
  })
  
  try {
    // ... cart logic
    
    InstanaHelper.trackBusinessMetric('cart.item.added', 1, {
      cartId,
      productId,
      quantity: qty
    });
    
    res.status(201).json({ success: true, cartId, item })
  } catch (error) {
    InstanaHelper.setError(error);
    logger.error('Error adding item to cart', {
      correlationId: req.correlationId,
      error: error.message
    })
    res.status(500).json({ error: 'Failed to add item to cart' })
  }
})
```

---

## Step 5: Configure Frontend Monitoring (2 hours)

### Install Instana EUM

```bash
cd frontend-ui
npm install --save @instana/eum
```

### Configure EUM

Update `frontend-ui/src/main.jsx`:
```javascript
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import ineum from '@instana/eum'

// Initialize Instana EUM
if (import.meta.env.PROD || import.meta.env.VITE_ENABLE_INSTANA === 'true') {
  ineum('reportingUrl', import.meta.env.VITE_INSTANA_EUM_URL || 'https://eum-red-saas.instana.io');
  ineum('key', import.meta.env.VITE_INSTANA_EUM_KEY || 'your-eum-key');
  ineum('trackSessions');
  ineum('page', window.location.pathname);
  
  // Track page views
  window.addEventListener('popstate', () => {
    ineum('page', window.location.pathname);
  });
  
  // Track errors
  window.addEventListener('error', (event) => {
    ineum('reportError', event.error);
  });
  
  // Track unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    ineum('reportError', event.reason);
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
```

### Add Custom Events

Create `frontend-ui/src/utils/instana.js`:
```javascript
import ineum from '@instana/eum'

export const trackCheckout = (orderId, amount, itemCount) => {
  if (typeof ineum === 'function') {
    ineum('reportEvent', 'checkout-complete', {
      orderId,
      amount,
      itemCount,
      timestamp: Date.now()
    });
  }
};

export const trackAddToCart = (productId, productName, price) => {
  if (typeof ineum === 'function') {
    ineum('reportEvent', 'add-to-cart', {
      productId,
      productName,
      price,
      timestamp: Date.now()
    });
  }
};

export const trackCartView = (itemCount, totalValue) => {
  if (typeof ineum === 'function') {
    ineum('reportEvent', 'cart-viewed', {
      itemCount,
      totalValue,
      timestamp: Date.now()
    });
  }
};

export const trackError = (errorType, errorMessage, context = {}) => {
  if (typeof ineum === 'function') {
    ineum('reportError', new Error(errorMessage), {
      type: errorType,
      ...context
    });
  }
};
```

Update `frontend-ui/src/components/Shop.jsx`:
```javascript
import { trackCheckout, trackAddToCart, trackCartView } from '../utils/instana'

// In addToCart function
const addToCart = useCallback(async (product) => {
  // ... existing logic
  
  trackAddToCart(product.id, product.name, product.price);
  
  // ... rest of logic
}, [cart])

// In handleCheckout function
const handleCheckout = async () => {
  // ... existing logic
  
  try {
    const response = await axios.post(/*...*/)
    
    trackCheckout(
      response.data.order?.orderId,
      cartTotal,
      cart.length
    );
    
    // ... rest of logic
  } catch (error) {
    trackError('checkout-failed', error.message, {
      cartTotal,
      itemCount: cart.length
    });
  }
}

// When cart is viewed
useEffect(() => {
  if (showCart && cart.length > 0) {
    trackCartView(cart.length, cartTotal);
  }
}, [showCart, cart.length, cartTotal])
```

---

## Step 6: Restart Services (15 minutes)

```bash
# Stop all services
./scripts/stop-local.sh

# Start Instana agent (if using Docker)
cd instana
docker-compose up -d
cd ..

# Start all services
./scripts/start-local.sh

# Verify services are instrumented
curl http://localhost:8084/health
curl http://localhost:8082/health
curl http://localhost:8081/health
```

---

## Step 7: Verify in Instana UI (30 minutes)

### Access Instana Dashboard
1. Log in to your Instana tenant
2. Navigate to **Applications**
3. You should see your services appearing

### Check Service Map
1. Go to **Applications** > **Services**
2. Look for:
   - catalog-svc
   - cart-svc
   - payment-svc
   - order-svc
   - batch-svc
   - frontend-api

### View Traces
1. Navigate to **Analytics** > **Calls**
2. Filter by service name
3. Click on individual traces to see:
   - Request flow
   - Response times
   - Custom annotations

### Generate Test Traffic

```bash
# Run this script to generate traffic
cat > test-traffic.sh << 'EOF'
#!/bin/bash

echo "Generating test traffic..."

for i in {1..50}; do
  # Fetch products
  curl -s http://localhost:8084/api/v1/products > /dev/null
  
  # Add to cart
  curl -s -X POST http://localhost:8082/api/v1/carts/test-cart-$i/items \
    -H "Content-Type: application/json" \
    -d '{"productId":"p-1001","qty":1,"price":99.95}' > /dev/null
  
  # Checkout
  curl -s -X POST http://localhost:8080/checkout \
    -H "Content-Type: application/json" \
    -d '{"cartId":"test-cart-'$i'","amount":99.95,"currency":"USD"}' > /dev/null
  
  echo "Request $i completed"
  sleep 1
done

echo "Test traffic generation complete!"
EOF

chmod +x test-traffic.sh
./test-traffic.sh
```

---

## Step 8: Create Dashboards (1 hour)

### Create Custom Dashboard

1. In Instana UI, go to **Dashboards** > **New Dashboard**
2. Name it "Resilience Demo - Overview"
3. Add widgets:

**Widget 1: Service Health**
- Type: Service List
- Filter: tag:project=resilience-demo
- Metrics: Error rate, Response time

**Widget 2: Request Rate**
- Type: Metric
- Service: All
- Metric: Calls per second

**Widget 3: Error Rate**
- Type: Metric
- Service: All
- Metric: Error percentage

**Widget 4: Response Time**
- Type: Metric
- Service: All
- Metric: P95 latency

**Widget 5: Service Map**
- Type: Service Map
- Filter: tag:project=resilience-demo

---

## Step 9: Configure Alerts (1 hour)

### Create Alert Rules

**Alert 1: High Error Rate**
```yaml
Name: High Error Rate - Resilience Demo
Condition: Error rate > 5% for 5 minutes
Services: catalog-svc, cart-svc, payment-svc
Severity: Warning
Notification: Email, Slack
```

**Alert 2: Slow Response Time**
```yaml
Name: Slow Response Time - Resilience Demo
Condition: P95 latency > 500ms for 5 minutes
Services: All
Severity: Warning
Notification: Email
```

**Alert 3: Service Down**
```yaml
Name: Service Down - Resilience Demo
Condition: Service unavailable
Services: All
Severity: Critical
Notification: Email, Slack, PagerDuty
```

---

## Step 10: Validation Checklist

- [ ] Instana agent is running and connected
- [ ] All 6 services appear in Instana UI
- [ ] Service map shows correct dependencies
- [ ] Traces are being collected
- [ ] Custom annotations are visible
- [ ] Frontend EUM is working
- [ ] Custom events are tracked
- [ ] Dashboards are created
- [ ] Alerts are configured
- [ ] Test traffic generates traces

---

## Troubleshooting

### Agent Not Connecting
```bash
# Check agent logs
docker logs instana-agent

# Verify credentials
echo $INSTANA_AGENT_KEY
echo $INSTANA_AGENT_ENDPOINT

# Test connectivity
curl -v https://ingress-red-saas.instana.io
```

### Services Not Appearing
```bash
# Check if collector is loaded
node -e "require('@instana/collector')()"

# Verify agent port
netstat -an | grep 42699

# Check service logs
tail -f logs/catalog-svc.log
```

### No Traces Visible
- Wait 1-2 minutes for data to appear
- Generate traffic using test script
- Check service logs for errors
- Verify agent is running

---

## Next Steps

Once Phase 1 is complete:
1. Review [PHASE2-TURBONOMIC-SETUP.md](./PHASE2-TURBONOMIC-SETUP.md)
2. Plan Turbonomic integration
3. Schedule Phase 2 kickoff

---

## Resources

- [Instana Documentation](https://www.ibm.com/docs/en/instana-observability)
- [Node.js Collector](https://www.ibm.com/docs/en/instana-observability/current?topic=nodejs-collector-installation)
- [EUM Documentation](https://www.ibm.com/docs/en/instana-observability/current?topic=monitoring-website)
- [Instana Community](https://community.ibm.com/community/user/aiops/communities/community-home?CommunityKey=7c67e5e6-5555-4d6e-8a43-b78e5e8f6c8a)

**Estimated Time to Complete:** 16-20 hours over 2 weeks

Good luck with Phase 1! 🚀