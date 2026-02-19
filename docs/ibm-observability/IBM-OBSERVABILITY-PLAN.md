# IBM Observability & AIOps Integration Plan

## Overview

This document outlines the implementation plan for integrating IBM's observability and AIOps solutions into the Resilience Demo application:

- **IBM Instana** - Application Performance Monitoring (APM) & Observability
- **IBM Turbonomic** - Application Resource Management (ARM) & Optimization
- **IBM Concert** - AIOps & Intelligent Automation

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [IBM Instana Integration](#ibm-instana-integration)
3. [IBM Turbonomic Integration](#ibm-turbonomic-integration)
4. [IBM Concert Integration](#ibm-concert-integration)
5. [Implementation Timeline](#implementation-timeline)
6. [Prerequisites](#prerequisites)
7. [Step-by-Step Implementation](#step-by-step-implementation)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     IBM Concert (AIOps)                      │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Intelligent Automation & Orchestration                │ │
│  │  - Incident Correlation                                │ │
│  │  - Root Cause Analysis                                 │ │
│  │  - Automated Remediation                               │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
           ▲                                    ▲
           │                                    │
    ┌──────┴──────┐                      ┌─────┴──────┐
    │             │                      │            │
┌───▼─────────────▼───┐          ┌──────▼────────────▼─────┐
│   IBM Instana        │          │   IBM Turbonomic        │
│   (Observability)    │          │   (Optimization)        │
│                      │          │                         │
│  - APM & Tracing     │          │  - Resource Mgmt        │
│  - Metrics           │          │  - Cost Optimization    │
│  - Logs              │          │  - Performance Tuning   │
│  - Alerts            │          │  - Capacity Planning    │
└──────────────────────┘          └─────────────────────────┘
           │                                    │
           └────────────────┬───────────────────┘
                           │
                ┌──────────▼──────────┐
                │  Resilience Demo    │
                │  Microservices      │
                │                     │
                │  - Frontend         │
                │  - Catalog Service  │
                │  - Cart Service     │
                │  - Payment Service  │
                │  - Order Service    │
                │  - Batch Service    │
                └─────────────────────┘
```

---

## IBM Instana Integration

### Purpose
- Real-time application performance monitoring
- Distributed tracing across microservices
- Automatic discovery and mapping
- End-user monitoring
- Infrastructure monitoring

### Key Features for Resilience Demo
1. **Distributed Tracing**: Track requests across all microservices
2. **Service Dependencies**: Visualize service relationships
3. **Performance Metrics**: Response times, error rates, throughput
4. **Custom Events**: Track cart operations, checkout flows
5. **Alerts**: Automated alerting on performance degradation

### Implementation Components

#### 1. Instana Agent Installation

**For Kubernetes/OpenShift:**
```yaml
# instana-agent.yaml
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

**For Docker/Local:**
```bash
docker run \
  --detach \
  --name instana-agent \
  --volume /var/run:/var/run \
  --volume /run:/run \
  --volume /dev:/dev:ro \
  --volume /sys:/sys:ro \
  --volume /var/log:/var/log:ro \
  --privileged \
  --net=host \
  --pid=host \
  --env="INSTANA_AGENT_KEY=<your-agent-key>" \
  --env="INSTANA_AGENT_ENDPOINT=ingress-red-saas.instana.io" \
  --env="INSTANA_AGENT_ENDPOINT_PORT=443" \
  --env="INSTANA_AGENT_ZONE=resilience-demo" \
  icr.io/instana/agent
```

#### 2. Node.js Instrumentation

**Install Instana Node.js Collector:**
```bash
# For each service
cd catalog-svc && npm install --save @instana/collector
cd cart-svc && npm install --save @instana/collector
cd payment-svc && npm install --save @instana/collector
cd order-svc && npm install --save @instana/collector
cd batch-svc && npm install --save @instana/collector
cd frontend && npm install --save @instana/collector
```

**Update each service's index.js:**
```javascript
// Add at the very top of each service file (before any other requires)
require('@instana/collector')();

// Rest of your service code...
import express from 'express'
// ...
```

**Advanced Configuration:**
```javascript
// For more control, use configuration object
require('@instana/collector')({
  serviceName: 'catalog-svc',
  agentHost: process.env.INSTANA_AGENT_HOST || 'localhost',
  agentPort: process.env.INSTANA_AGENT_PORT || 42699,
  tracing: {
    enabled: true,
    automaticTracingEnabled: true,
    stackTraceLength: 10
  },
  metrics: {
    transmissionDelay: 1000
  }
});
```

#### 3. Custom Instrumentation

**Add custom spans for business logic:**
```javascript
// In catalog-svc/index.js
const instana = require('@instana/collector');

app.get('/api/v1/products', (req, res) => {
  const span = instana.currentSpan();
  span.annotate('catalog.operation', 'fetch-products');
  span.annotate('catalog.count', products.size);
  
  logger.info('Fetching product catalog', {
    correlationId: req.correlationId
  })
  
  try {
    const productList = Array.from(products.values())
    productViewsTotal.inc()
    
    span.annotate('catalog.result', 'success');
    res.json(productList)
  } catch (error) {
    span.annotate('catalog.result', 'error');
    span.annotate('catalog.error', error.message);
    throw error;
  }
})
```

**Track custom metrics:**
```javascript
// Custom business metrics
const instana = require('@instana/collector');

function trackCartOperation(operation, success) {
  instana.currentSpan().annotate('cart.operation', operation);
  instana.currentSpan().annotate('cart.success', success);
}

// Usage
app.post('/api/v1/carts/:cartId/items', async (req, res) => {
  try {
    // ... cart logic
    trackCartOperation('add-item', true);
  } catch (error) {
    trackCartOperation('add-item', false);
    throw error;
  }
});
```

#### 4. Frontend Monitoring (EUM)

**Install Instana EUM:**
```bash
cd frontend-ui
npm install --save @instana/eum
```

**Configure in frontend-ui/src/main.jsx:**
```javascript
import ineum from '@instana/eum';

ineum('reportingUrl', 'https://eum-red-saas.instana.io');
ineum('key', '<your-eum-key>');
ineum('trackSessions');

// Track page loads
ineum('page', window.location.pathname);

// Track custom events
export function trackCheckout(orderId, amount) {
  ineum('reportEvent', 'checkout-complete', {
    orderId,
    amount,
    timestamp: Date.now()
  });
}

// Track errors
window.addEventListener('error', (event) => {
  ineum('reportError', event.error);
});
```

---

## IBM Turbonomic Integration

### Purpose
- Optimize resource allocation
- Reduce costs while maintaining performance
- Automate scaling decisions
- Capacity planning

### Key Features for Resilience Demo
1. **Resource Optimization**: Right-size containers and VMs
2. **Cost Management**: Identify cost-saving opportunities
3. **Performance Assurance**: Prevent resource contention
4. **Automated Actions**: Auto-scale based on demand

### Implementation Components

#### 1. Turbonomic Server Setup

**Prerequisites:**
- Kubernetes cluster or VM infrastructure
- Minimum 8 CPU cores, 32GB RAM for Turbonomic server

**Install via Helm:**
```bash
# Add Turbonomic Helm repository
helm repo add turbonomic https://turbonomic.github.io/t8c-install
helm repo update

# Create namespace
kubectl create namespace turbonomic

# Install Turbonomic
helm install turbonomic turbonomic/xl \
  --namespace turbonomic \
  --set global.repository=turbonomic \
  --set global.tag=8.13.0 \
  --set global.storageClassName=standard \
  --set global.storageSelector=false
```

#### 2. Connect to Kubernetes Cluster

**Create Service Account:**
```yaml
# turbonomic-sa.yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: turbonomic-user
  namespace: resilience-demo
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: turbonomic-cluster-role
rules:
- apiGroups: ["*"]
  resources: ["*"]
  verbs: ["get", "list", "watch"]
- apiGroups: ["apps"]
  resources: ["deployments", "replicasets", "statefulsets"]
  verbs: ["get", "list", "watch", "update", "patch"]
- apiGroups: [""]
  resources: ["pods", "nodes", "persistentvolumes", "persistentvolumeclaims"]
  verbs: ["get", "list", "watch", "update", "patch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: turbonomic-cluster-role-binding
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: turbonomic-cluster-role
subjects:
- kind: ServiceAccount
  name: turbonomic-user
  namespace: resilience-demo
```

**Add Target in Turbonomic UI:**
1. Navigate to Settings > Target Configuration
2. Click "New Target"
3. Select "Kubernetes/OpenShift"
4. Enter cluster API endpoint and service account token
5. Configure discovery scope

#### 3. Define Resource Policies

**Create policies for microservices:**
```yaml
# turbonomic-policies.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: turbonomic-policies
  namespace: resilience-demo
data:
  policies.json: |
    {
      "policies": [
        {
          "name": "Resilience Demo - Auto Scale",
          "scope": {
            "namespace": "resilience-demo"
          },
          "settings": {
            "autoScaling": {
              "enabled": true,
              "minReplicas": 2,
              "maxReplicas": 10,
              "targetCPU": 70,
              "targetMemory": 80
            }
          }
        },
        {
          "name": "Resilience Demo - Resource Limits",
          "scope": {
            "services": ["catalog-svc", "cart-svc", "payment-svc"]
          },
          "settings": {
            "resources": {
              "cpu": {
                "min": "100m",
                "max": "2000m"
              },
              "memory": {
                "min": "128Mi",
                "max": "2Gi"
              }
            }
          }
        }
      ]
    }
```

#### 4. Custom Metrics Integration

**Export custom metrics to Turbonomic:**
```javascript
// Add to each service
const turbonomicMetrics = {
  reportMetric(serviceName, metricName, value) {
    // Send to Turbonomic via REST API
    const payload = {
      target: serviceName,
      metrics: [{
        name: metricName,
        value: value,
        timestamp: Date.now()
      }]
    };
    
    // POST to Turbonomic API
    // Implementation depends on your Turbonomic setup
  }
};

// Usage
app.get('/api/v1/products', (req, res) => {
  const startTime = Date.now();
  
  // ... handle request
  
  const responseTime = Date.now() - startTime;
  turbonomicMetrics.reportMetric('catalog-svc', 'response_time', responseTime);
});
```

---

## IBM Concert Integration

### Purpose
- Unified AIOps platform
- Intelligent incident management
- Automated remediation
- Cross-domain correlation

### Key Features for Resilience Demo
1. **Incident Correlation**: Link related issues across services
2. **Root Cause Analysis**: AI-powered problem identification
3. **Automated Remediation**: Self-healing capabilities
4. **Predictive Analytics**: Prevent issues before they occur

### Implementation Components

#### 1. Concert Server Setup

**Prerequisites:**
- IBM Concert license
- Kubernetes cluster or VM infrastructure
- Integration with Instana and Turbonomic

**Install Concert:**
```bash
# Download Concert installer
# Follow IBM Concert installation guide

# Configure data sources
concert configure --add-source instana \
  --endpoint https://your-instana.instana.io \
  --api-key <your-api-key>

concert configure --add-source turbonomic \
  --endpoint https://your-turbonomic.com \
  --api-key <your-api-key>
```

#### 2. Define Automation Policies

**Create runbooks for common issues:**
```yaml
# concert-runbooks.yaml
apiVersion: concert.ibm.com/v1
kind: Runbook
metadata:
  name: high-error-rate-remediation
spec:
  trigger:
    condition: "error_rate > 5%"
    services: ["catalog-svc", "cart-svc", "payment-svc"]
  actions:
    - name: scale-up
      type: kubernetes
      params:
        resource: deployment
        action: scale
        replicas: "+2"
    - name: notify
      type: slack
      params:
        channel: "#resilience-alerts"
        message: "Auto-scaled {{service}} due to high error rate"
    - name: create-incident
      type: servicenow
      params:
        priority: "high"
        description: "High error rate detected in {{service}}"
```

**Memory leak detection and remediation:**
```yaml
apiVersion: concert.ibm.com/v1
kind: Runbook
metadata:
  name: memory-leak-remediation
spec:
  trigger:
    condition: "memory_usage > 90% for 5 minutes"
    services: ["*"]
  actions:
    - name: capture-heap-dump
      type: kubernetes-exec
      params:
        command: "node --heap-snapshot"
    - name: restart-pod
      type: kubernetes
      params:
        resource: pod
        action: restart
    - name: analyze-dump
      type: concert-ai
      params:
        analysis: "memory-leak-detection"
```

#### 3. AI-Powered Insights

**Configure Concert AI models:**
```yaml
# concert-ai-config.yaml
apiVersion: concert.ibm.com/v1
kind: AIModel
metadata:
  name: resilience-demo-anomaly-detection
spec:
  type: anomaly-detection
  training:
    dataSource: instana
    metrics:
      - response_time
      - error_rate
      - throughput
      - cpu_usage
      - memory_usage
    window: 30d
  inference:
    threshold: 0.85
    actions:
      - create-alert
      - trigger-runbook
```

#### 4. Integration with Existing Tools

**Webhook configuration for alerts:**
```javascript
// Add to frontend or monitoring service
const concertWebhook = {
  async sendAlert(alert) {
    await axios.post('https://concert.ibm.com/api/v1/alerts', {
      source: 'resilience-demo',
      severity: alert.severity,
      title: alert.title,
      description: alert.description,
      metadata: {
        service: alert.service,
        timestamp: Date.now(),
        correlationId: alert.correlationId
      }
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.CONCERT_API_KEY}`
      }
    });
  }
};

// Usage in error handling
try {
  // ... service logic
} catch (error) {
  await concertWebhook.sendAlert({
    severity: 'high',
    title: 'Service Error',
    description: error.message,
    service: 'catalog-svc',
    correlationId: req.correlationId
  });
}
```

---

## Implementation Timeline

### Phase 1: Foundation (Week 1-2)
- [ ] Set up IBM Instana agent
- [ ] Instrument Node.js services
- [ ] Configure basic tracing
- [ ] Set up dashboards
- [ ] Verify data collection

**Deliverables:**
- Instana agent running
- All services instrumented
- Basic traces visible
- Initial dashboards created

### Phase 2: Optimization (Week 3-4)
- [ ] Deploy Turbonomic
- [ ] Connect to Kubernetes cluster
- [ ] Define resource policies
- [ ] Configure auto-scaling
- [ ] Monitor optimization actions

**Deliverables:**
- Turbonomic operational
- Resource policies active
- Auto-scaling configured
- Cost reports generated

### Phase 3: Automation (Week 5-6)
- [ ] Install IBM Concert
- [ ] Integrate Instana + Turbonomic
- [ ] Create runbooks
- [ ] Configure AI models
- [ ] Test automated remediation

**Deliverables:**
- Concert platform operational
- Runbooks created and tested
- AI models trained
- Automated remediation working

### Phase 4: Optimization & Tuning (Week 7-8)
- [ ] Fine-tune alert thresholds
- [ ] Optimize runbook actions
- [ ] Train AI models with production data
- [ ] Document procedures
- [ ] Conduct training sessions

**Deliverables:**
- Optimized configurations
- Complete documentation
- Team training completed
- Production-ready system

---

## Prerequisites

### Infrastructure
- Kubernetes cluster (v1.24+) or OpenShift (4.10+)
- Minimum 16 CPU cores, 64GB RAM total
- Persistent storage (100GB+)
- Network connectivity to IBM SaaS endpoints

### Access & Licenses
- IBM Instana license/trial
- IBM Turbonomic license/trial
- IBM Concert license/trial
- Kubernetes cluster admin access
- Container registry access

### Skills Required
- Kubernetes/OpenShift administration
- Node.js development
- Observability concepts
- AIOps understanding

---

## Step-by-Step Implementation

### Step 1: Instana Setup (Day 1-3)

```bash
# 1. Get Instana credentials
# Sign up at https://www.instana.com/trial/

# 2. Install Instana agent
kubectl create namespace instana-agent
kubectl create secret generic instana-agent \
  --from-literal=key=<your-agent-key> \
  --namespace=instana-agent

kubectl apply -f instana-agent.yaml

# 3. Verify agent is running
kubectl get pods -n instana-agent
kubectl logs -n instana-agent -l app=instana-agent

# 4. Instrument services
cd catalog-svc
npm install --save @instana/collector

# Add to top of index.js
echo "require('@instana/collector')();" | cat - index.js > temp && mv temp index.js

# Repeat for all services

# 5. Restart services
./scripts/stop-local.sh
./scripts/start-local.sh

# 6. Verify in Instana UI
# Navigate to Applications > Resilience Demo
# Check for service traces
```

### Step 2: Turbonomic Setup (Day 4-7)

```bash
# 1. Install Turbonomic
helm install turbonomic turbonomic/xl \
  --namespace turbonomic \
  --create-namespace

# 2. Wait for pods to be ready
kubectl wait --for=condition=ready pod \
  --all -n turbonomic \
  --timeout=600s

# 3. Get Turbonomic UI URL
kubectl get svc -n turbonomic turbonomic-nginx

# 4. Access UI and complete setup wizard

# 5. Add Kubernetes target
# UI: Settings > Target Configuration > New Target > Kubernetes

# 6. Configure policies
kubectl apply -f turbonomic-policies.yaml

# 7. Monitor recommendations
# UI: Dashboard > Actions
```

### Step 3: Concert Setup (Day 8-14)

```bash
# 1. Install Concert (follow IBM documentation)

# 2. Configure data sources
concert configure --add-source instana
concert configure --add-source turbonomic

# 3. Create runbooks
kubectl apply -f concert-runbooks.yaml

# 4. Configure AI models
kubectl apply -f concert-ai-config.yaml

# 5. Test automation
# Trigger a test incident and verify remediation
```

---

## Monitoring & Validation

### Health Checks

```bash
# Check Instana agent
kubectl get pods -n instana-agent
curl http://localhost:42699/com.instana.plugin.generic.hardware

# Check Turbonomic
kubectl get pods -n turbonomic
curl -k https://turbonomic-api/health

# Check Concert
concert status
```

### Validation Tests

1. **Trace Validation:**
   - Generate traffic to services
   - Verify traces appear in Instana
   - Check service dependencies are mapped

2. **Optimization Validation:**
   - Review Turbonomic recommendations
   - Execute a test action
   - Verify resource changes

3. **Automation Validation:**
   - Trigger a test alert
   - Verify Concert runbook executes
   - Check remediation actions

---

## Cost Estimates

### IBM Instana
- **SaaS**: ~$75/host/month
- **Self-hosted**: License + infrastructure costs
- **Trial**: 14-day free trial available

### IBM Turbonomic
- **SaaS**: ~$100/VM/month
- **Self-hosted**: License + infrastructure costs
- **Trial**: 30-day free trial available

### IBM Concert
- **Enterprise**: Custom pricing
- **Trial**: Contact IBM for trial access

**Total Estimated Monthly Cost (SaaS):**
- Small deployment (6 services): ~$500-1000/month
- Medium deployment (20 services): ~$2000-4000/month
- Enterprise deployment: Custom pricing

---

## Support & Resources

### Documentation
- [Instana Documentation](https://www.ibm.com/docs/en/instana-observability)
- [Turbonomic Documentation](https://www.ibm.com/docs/en/tarm)
- [Concert Documentation](https://www.ibm.com/docs/en/concert)

### Community
- [Instana Community](https://community.ibm.com/community/user/aiops/communities/community-home?CommunityKey=7c67e5e6-5555-4d6e-8a43-b78e5e8f6c8a)
- [Turbonomic Community](https://community.ibm.com/community/user/aiops/communities/community-home?CommunityKey=461c0b9e-4f28-4e6e-b9e8-0e6e8f6c8a43)

### Training
- IBM Skills Gateway
- IBM Training Portal
- Hands-on labs

---

## Next Steps

1. **Review this plan** with your team
2. **Obtain licenses/trials** for IBM products
3. **Set up infrastructure** (Kubernetes cluster)
4. **Follow implementation timeline**
5. **Start with Phase 1** (Instana)
6. **Iterate and improve** based on learnings

For questions or assistance, refer to IBM documentation or contact IBM support.