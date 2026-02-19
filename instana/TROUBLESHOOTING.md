# 🔧 Instana Troubleshooting Guide

## 🎯 Quick Diagnosis

**Problem?** Find your issue below and follow the solution.

---

## 🚨 Common Issues

### 1. Instana Agent Won't Connect

**Symptoms:**
- Agent container running but no connection
- Services not appearing in Instana dashboard
- Agent logs show connection errors

**Diagnosis:**
```bash
cd instana
docker-compose logs -f
```

**Solutions:**

#### A. Invalid Credentials
```bash
# Check your .env file
cat .env

# Verify these values:
# - INSTANA_AGENT_KEY (should be long alphanumeric string)
# - INSTANA_AGENT_ENDPOINT (should start with https://)

# Fix: Get correct values from Instana dashboard
# Settings → Agents → Copy agent key and endpoint
```

#### B. Network Issues
```bash
# Test connectivity
curl -v https://your-instana-endpoint.instana.io

# If fails, check:
# - Firewall settings
# - VPN connection
# - Corporate proxy settings
```

#### C. Wrong Endpoint Format
```bash
# Correct format:
INSTANA_AGENT_ENDPOINT=https://ingress-red-saas.instana.io

# Wrong formats:
# - Missing https://
# - Extra /api at end
# - Wrong domain
```

**Fix:**
```bash
# Edit .env with correct values
nano instana/.env

# Restart agent
docker-compose restart
```

---

### 2. Services Not Appearing in Dashboard

**Symptoms:**
- Agent connected successfully
- Services running
- But no services in Instana dashboard

**Diagnosis:**
```bash
# Check if collector is installed
cd catalog-svc
npm list @instana/collector

# Check service logs
tail -f ../logs/catalog-svc.log
```

**Solutions:**

#### A. Collector Not Installed
```bash
# Run setup script
./scripts/setup-instana.sh

# Or install manually in each service
cd catalog-svc && npm install @instana/collector
cd ../cart-svc && npm install @instana/collector
# ... repeat for all services
```

#### B. Instrumentation Not Loaded
```bash
# Check first line of service file
head -n 5 catalog-svc/index.js

# Should see:
# import '../shared/instana-instrumentation.js'

# If missing, instrumentation wasn't added
```

#### C. Services Not Restarted
```bash
# Stop all services
./scripts/stop-local.sh

# Start with Instana enabled
./scripts/start-local.sh

# Verify services are running
ps aux | grep node
```

**Fix:**
```bash
# Complete restart
./scripts/stop-local.sh
sleep 5
./scripts/start-local.sh

# Wait 2 minutes
# Check Instana dashboard
```

---

### 3. No Traces Appearing

**Symptoms:**
- Services visible in dashboard
- But no traces or calls showing

**Diagnosis:**
```bash
# Check if traffic is being generated
curl http://localhost:8080/api/products

# Check service health
curl http://localhost:8080/health
```

**Solutions:**

#### A. No Traffic Generated
```bash
# Generate traffic manually
for i in {1..10}; do
  curl http://localhost:8080/api/products
  sleep 1
done

# Or use the UI
open http://localhost:5173
# Click around, add items, checkout
```

#### B. Wait Longer
```
Instana processes data in batches.
Wait 1-2 minutes after generating traffic.
Then refresh the dashboard.
```

#### C. Trace Sampling
```
By default, Instana samples traces.
Not every request will appear.
Generate more traffic to see more traces.
```

**Fix:**
```bash
# Generate sustained traffic
while true; do
  curl -s http://localhost:8080/api/products > /dev/null
  curl -s http://localhost:8080/health > /dev/null
  sleep 2
done

# Let run for 2-3 minutes
# Check Instana dashboard
```

---

### 4. High Performance Overhead

**Symptoms:**
- Services slower than usual
- High CPU usage
- Increased memory consumption

**Diagnosis:**
```bash
# Check resource usage
docker stats

# Check service response times
time curl http://localhost:8080/api/products
```

**Solutions:**

#### A. Disable Instana Temporarily
```bash
# Set environment variable
export INSTANA_ENABLED=false

# Restart services
./scripts/stop-local.sh
./scripts/start-local.sh

# Test performance
time curl http://localhost:8080/api/products
```

#### B. Adjust Trace Sampling
```javascript
// In shared/instana-instrumentation.js
instana({
  tracing: {
    enabled: true,
    // Add sampling
    samplingRate: 0.5  // Sample 50% of requests
  }
});
```

#### C. Reduce Metric Frequency
```javascript
// In shared/instana-instrumentation.js
instana({
  metrics: {
    transmissionDelay: 5000  // Send every 5 seconds instead of 1
  }
});
```

**Fix:**
```bash
# If overhead is acceptable (<100ms), no action needed
# If overhead is high (>200ms), adjust sampling or disable
```

---

### 5. Docker Issues

**Symptoms:**
- Docker commands fail
- Agent container won't start
- Port conflicts

**Diagnosis:**
```bash
# Check Docker is running
docker info

# Check for port conflicts
lsof -i :42699

# Check container status
docker ps -a
```

**Solutions:**

#### A. Docker Not Running
```bash
# Start Docker Desktop
open -a Docker

# Wait for Docker to start
# Try again
```

#### B. Port Already in Use
```bash
# Find what's using port 42699
lsof -i :42699

# Kill the process
kill -9 <PID>

# Or change Instana agent port in docker-compose.yml
```

#### C. Container Won't Start
```bash
# Check logs
docker-compose logs

# Remove and recreate
docker-compose down
docker-compose up -d
```

**Fix:**
```bash
# Complete Docker reset
docker-compose down
docker system prune -f
docker-compose up -d
```

---

### 6. Environment Variable Issues

**Symptoms:**
- Services start but Instana not enabled
- Logs show "Instana collector not available"

**Diagnosis:**
```bash
# Check if .env is loaded
cat instana/.env

# Check service environment
ps aux | grep node
```

**Solutions:**

#### A. .env File Missing
```bash
# Create from template
cp instana/.env.example instana/.env

# Edit with your credentials
nano instana/.env
```

#### B. Wrong Environment Variables
```bash
# Services use these variables:
# - INSTANA_ENABLED (default: true)
# - INSTANA_AGENT_HOST (default: localhost)
# - INSTANA_AGENT_PORT (default: 42699)

# Check if set correctly
echo $INSTANA_ENABLED
```

#### C. Variables Not Exported
```bash
# Export if needed
export INSTANA_ENABLED=true
export INSTANA_AGENT_HOST=localhost
export INSTANA_AGENT_PORT=42699
```

**Fix:**
```bash
# Ensure .env exists and is correct
cat instana/.env

# Restart services
./scripts/stop-local.sh
./scripts/start-local.sh
```

---

## 🔍 Diagnostic Commands

### Check Everything
```bash
# 1. Docker status
docker info
docker ps

# 2. Agent status
cd instana && docker-compose ps && docker-compose logs --tail=50

# 3. Service status
ps aux | grep node

# 4. Collector installation
cd catalog-svc && npm list @instana/collector

# 5. Service logs
tail -f logs/*.log

# 6. Test connectivity
curl http://localhost:8080/health
curl http://localhost:8080/api/products
```

### Generate Test Traffic
```bash
# Simple test
curl http://localhost:8080/api/products

# Load test
for i in {1..100}; do
  curl -s http://localhost:8080/api/products > /dev/null
  echo "Request $i"
done

# Full workflow test
# 1. View products
curl http://localhost:8080/api/products

# 2. Add to cart
curl -X POST http://localhost:8080/api/cart \
  -H "Content-Type: application/json" \
  -d '{"productId":"p-1001","quantity":2}'

# 3. Checkout
curl -X POST http://localhost:8080/checkout \
  -H "Content-Type: application/json" \
  -d '{"cartId":"test-123","amount":199.90,"currency":"USD"}'
```

---

## 📊 Health Check Checklist

Run through this checklist to verify everything is working:

- [ ] Docker is running
- [ ] Instana agent container is up
- [ ] Agent logs show successful connection
- [ ] All 6 services are running
- [ ] Services show "Instana instrumentation enabled" in logs
- [ ] Services appear in Instana dashboard (wait 2 min)
- [ ] Traffic is being generated
- [ ] Traces appear in Instana (wait 2 min after traffic)
- [ ] Service map shows all dependencies
- [ ] Business metrics are tracked
- [ ] Performance overhead is acceptable

---

## 🆘 Still Having Issues?

### 1. Collect Information
```bash
# System info
uname -a
node --version
docker --version

# Service status
ps aux | grep node

# Agent status
cd instana && docker-compose ps && docker-compose logs

# Service logs
cat logs/catalog-svc.log
cat logs/frontend.log
```

### 2. Check Documentation
- [`README.md`](README.md) - Overview
- [`SETUP.md`](SETUP.md) - Setup guide
- [`TESTING.md`](TESTING.md) - Testing checklist

### 3. Common Solutions
- Restart everything: `./scripts/stop-local.sh && ./scripts/start-local.sh`
- Reinstall collector: `./scripts/setup-instana.sh`
- Check credentials: `cat instana/.env`
- Wait longer: Instana needs 1-2 minutes to process data

### 4. Create Issue
If still stuck, create a GitHub issue with:
- Problem description
- Steps to reproduce
- Error messages
- System information
- Logs (from above commands)

---

## ✅ Quick Fixes

| Problem | Quick Fix |
|---------|-----------|
| Agent won't connect | Check `instana/.env` credentials |
| Services not appearing | Run `./scripts/setup-instana.sh` |
| No traces | Generate traffic, wait 2 minutes |
| High overhead | Set `INSTANA_ENABLED=false` temporarily |
| Docker issues | Restart Docker Desktop |
| Port conflicts | Change port in `docker-compose.yml` |

---

**Need more help?** See [`README.md`](README.md) or create an issue.