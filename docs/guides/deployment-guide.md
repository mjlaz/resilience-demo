# Resilience Demo - Deployment Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Local Development Setup](#local-development-setup)
3. [OpenShift Deployment](#openshift-deployment)
4. [Configuration Management](#configuration-management)
5. [Monitoring Setup](#monitoring-setup)
6. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Tools
- **OpenShift CLI (oc)**: v4.12+
- **kubectl**: v1.26+
- **Docker**: v20.10+
- **Node.js**: v20 LTS
- **Helm**: v3.12+
- **Git**: v2.40+

### Access Requirements
- OpenShift cluster access with cluster-admin or project-admin role
- Container registry credentials
- Instana license key
- Turbonomic license key

### System Requirements
- **Minimum**: 4 CPU cores, 16GB RAM
- **Recommended**: 8 CPU cores, 32GB RAM
- **Storage**: 50GB available

---

## Local Development Setup

### 1. Clone Repository
```bash
git clone https://github.com/your-org/resilience-demo.git
cd resilience-demo
```

### 2. Install Dependencies
```bash
# Install dependencies for all services
for service in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  cd $service
  npm install
  cd ..
done
```

### 3. Start Services Locally
```bash
# Terminal 1 - Frontend
cd frontend
npm start

# Terminal 2 - Cart Service
cd cart-svc
npm start

# Terminal 3 - Payment Service
cd payment-svc
npm start

# Terminal 4 - Order Service
cd order-svc
npm start

# Terminal 5 - Catalog Service
cd catalog-svc
npm start

# Terminal 6 - Batch Service
cd batch-svc
npm start
```

### 4. Test Local Setup
```bash
# Test catalog
curl http://localhost:8080/api/v1/products

# Test checkout flow
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"test-cart","amount":99.99,"currency":"USD"}'
```

---

## OpenShift Deployment

### Phase 1: Cluster Preparation

#### 1.1 Create Project
```bash
oc new-project resilience-demo
oc project resilience-demo
```

#### 1.2 Create Service Accounts
```bash
oc create serviceaccount frontend
oc create serviceaccount cart-svc
oc create serviceaccount payment-svc
oc create serviceaccount order-svc
oc create serviceaccount catalog-svc
oc create serviceaccount batch-svc
```

#### 1.3 Configure RBAC
```bash
# Apply RBAC policies
cat <<EOF | oc apply -f -
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: service-reader
  namespace: resilience-demo
rules:
- apiGroups: [""]
  resources: ["services", "endpoints"]
  verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: service-reader-binding
  namespace: resilience-demo
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: service-reader
subjects:
- kind: ServiceAccount
  name: frontend
- kind: ServiceAccount
  name: cart-svc
- kind: ServiceAccount
  name: payment-svc
- kind: ServiceAccount
  name: order-svc
- kind: ServiceAccount
  name: catalog-svc
- kind: ServiceAccount
  name: batch-svc
EOF
```

### Phase 2: Build Container Images

#### 2.1 Build Images
```bash
# Build all service images
for service in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  echo "Building $service..."
  docker build -t resilience-demo/$service:latest ./$service
done
```

#### 2.2 Tag Images
```bash
REGISTRY="your-registry.io/resilience-demo"
VERSION="1.0.0"

for service in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  docker tag resilience-demo/$service:latest $REGISTRY/$service:$VERSION
  docker tag resilience-demo/$service:latest $REGISTRY/$service:latest
done
```

#### 2.3 Push Images
```bash
# Login to registry
docker login your-registry.io

# Push images
for service in frontend cart-svc payment-svc order-svc catalog-svc batch-svc; do
  docker push $REGISTRY/$service:$VERSION
  docker push $REGISTRY/$service:latest
done
```

### Phase 3: Deploy Infrastructure

#### 3.1 Deploy PostgreSQL
```bash
cat <<EOF | oc apply -f -
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: postgresql
  namespace: resilience-demo
spec:
  serviceName: postgresql
  replicas: 1
  selector:
    matchLabels:
      app: postgresql
  template:
    metadata:
      labels:
        app: postgresql
    spec:
      containers:
      - name: postgresql
        image: postgres:15-alpine
        ports:
        - containerPort: 5432
          name: postgres
        env:
        - name: POSTGRES_DB
          value: resilience_demo
        - name: POSTGRES_USER
          valueFrom:
            secretKeyRef:
              name: postgresql-secret
              key: username
        - name: POSTGRES_PASSWORD
          valueFrom:
            secretKeyRef:
              name: postgresql-secret
              key: password
        volumeMounts:
        - name: postgresql-data
          mountPath: /var/lib/postgresql/data
        resources:
          requests:
            cpu: 500m
            memory: 1Gi
          limits:
            cpu: 2000m
            memory: 2Gi
  volumeClaimTemplates:
  - metadata:
      name: postgresql-data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 10Gi
---
apiVersion: v1
kind: Service
metadata:
  name: postgresql
  namespace: resilience-demo
spec:
  selector:
    app: postgresql
  ports:
  - port: 5432
    targetPort: 5432
  clusterIP: None
EOF
```

#### 3.2 Deploy Redis
```bash
cat <<EOF | oc apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: redis
  namespace: resilience-demo
spec:
  replicas: 1
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      containers:
      - name: redis
        image: redis:7-alpine
        ports:
        - containerPort: 6379
          name: redis
        resources:
          requests:
            cpu: 100m
            memory: 256Mi
          limits:
            cpu: 500m
            memory: 512Mi
---
apiVersion: v1
kind: Service
metadata:
  name: redis
  namespace: resilience-demo
spec:
  selector:
    app: redis
  ports:
  - port: 6379
    targetPort: 6379
EOF
```

### Phase 4: Deploy Application Services

#### 4.1 Create Secrets
```bash
# Create database secret
oc create secret generic postgresql-secret \
  --from-literal=username=resilience_user \
  --from-literal=password=$(openssl rand -base64 32)

# Create JWT secret
oc create secret generic jwt-secret \
  --from-literal=secret=$(openssl rand -base64 64)

# Create Instana secret
oc create secret generic instana-secret \
  --from-literal=agent-key=YOUR_INSTANA_KEY
```

#### 4.2 Deploy Services
```bash
# Deploy all services
oc apply -f deploy/00-namespace.yaml
oc apply -f deploy/catalog-svc.yaml
oc apply -f deploy/cart-svc.yaml
oc apply -f deploy/payment-svc.yaml
oc apply -f deploy/order-svc.yaml
oc apply -f deploy/batch-svc.yaml
oc apply -f deploy/frontend.yaml

# Deploy HPAs
oc apply -f deploy/cart-hpa.yaml
oc apply -f deploy/payment-hpa.yaml
```

#### 4.3 Verify Deployment
```bash
# Check pod status
oc get pods -n resilience-demo

# Check services
oc get svc -n resilience-demo

# Check logs
oc logs -f deployment/frontend -n resilience-demo
```

### Phase 5: Configure Networking

#### 5.1 Create Route
```bash
cat <<EOF | oc apply -f -
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: resilience-demo
  namespace: resilience-demo
spec:
  to:
    kind: Service
    name: frontend
  port:
    targetPort: http
  tls:
    termination: edge
    insecureEdgeTerminationPolicy: Redirect
EOF
```

#### 5.2 Get Application URL
```bash
oc get route resilience-demo -n resilience-demo -o jsonpath='{.spec.host}'
```

---

## Configuration Management

### Environment Variables

#### Frontend
```bash
CATALOG_URL=http://catalog-svc:80
CART_URL=http://cart-svc:80
PAYMENT_URL=http://payment-svc:80
ORDER_URL=http://order-svc:80
LOG_LEVEL=info
NODE_ENV=production
```

#### Cart Service
```bash
REDIS_HOST=redis
REDIS_PORT=6379
DATABASE_URL=postgresql://user:pass@postgresql:5432/resilience_demo
LOG_LEVEL=info
NODE_ENV=production
```

#### Payment Service
```bash
DATABASE_URL=postgresql://user:pass@postgresql:5432/resilience_demo
LOG_LEVEL=info
NODE_ENV=production
FAULT_INJECTION_ENABLED=true
```

### ConfigMaps
```bash
# Create ConfigMap for each service
oc create configmap frontend-config \
  --from-literal=CATALOG_URL=http://catalog-svc:80 \
  --from-literal=CART_URL=http://cart-svc:80 \
  --from-literal=PAYMENT_URL=http://payment-svc:80 \
  --from-literal=ORDER_URL=http://order-svc:80
```

---

## Monitoring Setup

### 1. Deploy Prometheus
```bash
# Using Prometheus Operator
oc apply -f https://raw.githubusercontent.com/prometheus-operator/prometheus-operator/main/bundle.yaml

# Create ServiceMonitor
cat <<EOF | oc apply -f -
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: resilience-demo-metrics
  namespace: resilience-demo
spec:
  selector:
    matchLabels:
      monitoring: enabled
  endpoints:
  - port: http
    path: /metrics
    interval: 30s
EOF
```

### 2. Deploy Grafana
```bash
# Deploy Grafana
oc apply -f https://raw.githubusercontent.com/grafana/grafana/main/deploy/kubernetes/grafana.yaml

# Import dashboards
# See docs/grafana-dashboards/ for dashboard JSON files
```

### 3. Deploy Instana Agent
```bash
cat <<EOF | oc apply -f -
apiVersion: instana.io/v1
kind: InstanaAgent
metadata:
  name: instana-agent
  namespace: resilience-demo
spec:
  agent:
    key: YOUR_INSTANA_KEY
    endpointHost: ingress-red-saas.instana.io
    endpointPort: "443"
  cluster:
    name: resilience-demo-cluster
  zone:
    name: resilience-demo
EOF
```

---

## Troubleshooting

### Common Issues

#### Pods Not Starting
```bash
# Check pod events
oc describe pod <pod-name> -n resilience-demo

# Check logs
oc logs <pod-name> -n resilience-demo

# Check resource constraints
oc get resourcequota -n resilience-demo
```

#### Service Communication Issues
```bash
# Test service connectivity
oc run test-pod --image=curlimages/curl -it --rm -- sh
curl http://catalog-svc/api/v1/products

# Check network policies
oc get networkpolicies -n resilience-demo

# Check DNS resolution
oc run test-dns --image=busybox -it --rm -- nslookup catalog-svc
```

#### Database Connection Issues
```bash
# Check PostgreSQL status
oc get pods -l app=postgresql -n resilience-demo

# Test database connection
oc run psql-test --image=postgres:15-alpine -it --rm -- \
  psql -h postgresql -U resilience_user -d resilience_demo

# Check secrets
oc get secret postgresql-secret -o yaml
```

#### Performance Issues
```bash
# Check resource usage
oc top pods -n resilience-demo

# Check HPA status
oc get hpa -n resilience-demo

# Check metrics
oc port-forward svc/prometheus 9090:9090
# Open http://localhost:9090
```

### Debug Commands
```bash
# Get all resources
oc get all -n resilience-demo

# Describe deployment
oc describe deployment frontend -n resilience-demo

# Get events
oc get events -n resilience-demo --sort-by='.lastTimestamp'

# Execute command in pod
oc exec -it <pod-name> -n resilience-demo -- /bin/sh

# Port forward for local testing
oc port-forward svc/frontend 8080:80 -n resilience-demo
```

---

## Rollback Procedures

### Rollback Deployment
```bash
# View rollout history
oc rollout history deployment/frontend -n resilience-demo

# Rollback to previous version
oc rollout undo deployment/frontend -n resilience-demo

# Rollback to specific revision
oc rollout undo deployment/frontend --to-revision=2 -n resilience-demo
```

### Emergency Procedures
```bash
# Scale down problematic service
oc scale deployment/payment-svc --replicas=0 -n resilience-demo

# Delete and recreate
oc delete deployment payment-svc -n resilience-demo
oc apply -f deploy/payment-svc.yaml

# Restart all pods
oc rollout restart deployment/frontend -n resilience-demo
```

---

## Maintenance

### Regular Tasks
- **Daily**: Check pod health, review logs
- **Weekly**: Review metrics, update dependencies
- **Monthly**: Security scans, backup verification
- **Quarterly**: Disaster recovery test, capacity planning

### Backup Procedures
```bash
# Backup PostgreSQL
oc exec postgresql-0 -n resilience-demo -- \
  pg_dump -U resilience_user resilience_demo > backup.sql

# Backup configurations
oc get all,configmap,secret -n resilience-demo -o yaml > backup-config.yaml
```

### Update Procedures
```bash
# Update image version
oc set image deployment/frontend frontend=resilience-demo/frontend:1.1.0

# Update with zero downtime
oc patch deployment frontend -p '{"spec":{"strategy":{"type":"RollingUpdate","rollingUpdate":{"maxSurge":1,"maxUnavailable":0}}}}'
```

---

## Security Checklist

- [ ] All secrets stored in Vault/Secrets Manager
- [ ] TLS enabled for all services
- [ ] Network policies configured
- [ ] RBAC properly configured
- [ ] Container images scanned for vulnerabilities
- [ ] Security contexts applied to all pods
- [ ] Audit logging enabled
- [ ] Regular security updates applied

---

## Performance Tuning

### Resource Optimization
```yaml
# Recommended resource settings
resources:
  requests:
    cpu: "200m"
    memory: "256Mi"
  limits:
    cpu: "1000m"
    memory: "512Mi"
```

### HPA Configuration
```yaml
# Optimal HPA settings
minReplicas: 2
maxReplicas: 10
metrics:
- type: Resource
  resource:
    name: cpu
    target:
      type: Utilization
      averageUtilization: 70
- type: Resource
  resource:
    name: memory
    target:
      type: Utilization
      averageUtilization: 80
```

---

## Support

### Getting Help
- **Documentation**: https://github.com/your-org/resilience-demo/docs
- **Issues**: https://github.com/your-org/resilience-demo/issues
- **Slack**: #resilience-demo
- **Email**: support@your-org.com

### Escalation Path
1. **L1**: Development Team
2. **L2**: Platform Team
3. **L3**: Architecture Team
4. **L4**: Vendor Support (Instana/Turbonomic)