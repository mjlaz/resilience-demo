# Next Steps Guide - Post Code Review

## Immediate Actions Required

### 1. Environment Configuration (5 minutes)

```bash
# Navigate to frontend-ui directory
cd frontend-ui

# Copy environment template
cp .env.example .env

# Edit .env file with your configuration
nano .env  # or use your preferred editor
```

**Edit `.env` file:**
```env
# For local development (default)
VITE_API_BASE=http://localhost:8080
VITE_CATALOG_URL=http://localhost:8084
VITE_CART_URL=http://localhost:8082
NODE_ENV=development

# For production deployment
# VITE_API_BASE=https://api.yourdomain.com
# VITE_CATALOG_URL=https://catalog.yourdomain.com
# VITE_CART_URL=https://cart.yourdomain.com
# NODE_ENV=production
```

### 2. Restart Services (2 minutes)

```bash
# Stop all running services
./scripts/stop-local.sh

# Start services with new configuration
./scripts/start-local.sh

# Verify services are running
curl http://localhost:8084/health  # Catalog service
curl http://localhost:8082/health  # Cart service
curl http://localhost:8080/health  # Frontend service
```

### 3. Verify Changes (5 minutes)

**Test the Shop UI:**
1. Open http://localhost:5173 in your browser
2. Test adding products to cart
3. Try adding more items than available inventory (should show error)
4. Test rapid clicking on "Add to Cart" (should be debounced)
5. Test checkout flow
6. Verify error messages are user-friendly

**Check Console:**
- Open browser DevTools (F12)
- Verify no errors in console
- Check Network tab for API calls

### 4. Review Documentation (10 minutes)

Read the comprehensive fix documentation:
```bash
cat docs/CODE-REVIEW-FIXES.md
```

Key sections:
- Security improvements
- Functionality enhancements
- Performance optimizations
- Migration guide

---

## Production Deployment Checklist

### Pre-Deployment

- [ ] Set production environment variables
- [ ] Update `ALLOWED_IMAGE_DOMAINS` in catalog-svc/index.js
- [ ] Run production build: `cd frontend-ui && npm run build`
- [ ] Test production build locally
- [ ] Review security settings
- [ ] Update CORS configuration for production domains

### Deployment

- [ ] Deploy backend services
- [ ] Deploy frontend UI
- [ ] Configure load balancer/reverse proxy
- [ ] Set up SSL certificates
- [ ] Configure monitoring and logging

### Post-Deployment

- [ ] Smoke test all endpoints
- [ ] Verify error handling
- [ ] Check performance metrics
- [ ] Monitor logs for issues
- [ ] Test cart operations end-to-end

---

## Optional Improvements

### 1. Add Automated Tests

**Unit Tests for Shop Component:**
```bash
cd frontend-ui
npm install --save-dev @testing-library/react @testing-library/jest-dom vitest
```

Create `frontend-ui/src/components/__tests__/Shop.test.jsx`:
```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Shop from '../Shop'

describe('Shop Component', () => {
  it('should prevent adding items beyond inventory', async () => {
    // Test implementation
  })
  
  it('should debounce rapid add-to-cart clicks', async () => {
    // Test implementation
  })
})
```

### 2. Add Error Boundary

Create `frontend-ui/src/components/ErrorBoundary.jsx` for graceful error handling.

### 3. Add Analytics

Integrate analytics to track:
- Cart abandonment rate
- Checkout success rate
- Error frequency
- User behavior patterns

### 4. Performance Monitoring

Add performance tracking:
- Page load times
- API response times
- Cart operation latency
- Checkout completion time

---

## Monitoring Setup

### Application Logs

**Check service logs:**
```bash
# View catalog service logs
tail -f logs/catalog-svc.log

# View cart service logs
tail -f logs/cart-svc.log

# View frontend logs
tail -f logs/frontend.log
```

### Health Checks

Set up automated health checks:
```bash
# Create health check script
cat > scripts/health-check.sh << 'EOF'
#!/bin/bash
services=("8080:Frontend" "8081:Payment" "8082:Cart" "8083:Order" "8084:Catalog" "8085:Batch")

for service in "${services[@]}"; do
  port="${service%%:*}"
  name="${service##*:}"
  if curl -sf http://localhost:$port/health > /dev/null; then
    echo "✓ $name service (port $port) is healthy"
  else
    echo "✗ $name service (port $port) is down"
  fi
done
EOF

chmod +x scripts/health-check.sh
./scripts/health-check.sh
```

---

## Troubleshooting

### Issue: Environment variables not working

**Solution:**
```bash
# Verify .env file exists
ls -la frontend-ui/.env

# Restart Vite dev server
cd frontend-ui
npm run dev
```

### Issue: Cart sync failures

**Solution:**
- Check cart service is running: `curl http://localhost:8082/health`
- Check browser console for specific error messages
- Verify CORS configuration

### Issue: Build errors

**Solution:**
```bash
# Clear node_modules and reinstall
cd frontend-ui
rm -rf node_modules package-lock.json
npm install
npm run build
```

---

## Support and Resources

### Documentation
- [Code Review Fixes](./CODE-REVIEW-FIXES.md) - Detailed fix documentation
- [Local Demo Guide](./LOCAL-DEMO-GUIDE.md) - Interactive shop demo
- [Testing Guide](./testing-guide.md) - Load and chaos testing

### Getting Help
1. Check logs in `logs/` directory
2. Review error messages in browser console
3. Verify all services are running with health checks
4. Check environment variables are set correctly

---

## Success Criteria

You've successfully completed the next steps when:

- ✅ Environment variables are configured
- ✅ All services start without errors
- ✅ Shop UI loads and functions correctly
- ✅ Cart operations work with inventory validation
- ✅ Error messages are user-friendly
- ✅ No console errors in browser
- ✅ Checkout flow completes successfully
- ✅ Production build succeeds

---

## Timeline Estimate

- **Immediate setup:** 15-20 minutes
- **Testing and verification:** 30 minutes
- **Production deployment:** 1-2 hours
- **Optional improvements:** 2-4 hours

---

## Next Phase: IBM Observability Integration

See [IBM-OBSERVABILITY-PLAN.md](./IBM-OBSERVABILITY-PLAN.md) for detailed implementation plan for:
- IBM Instana (APM & Observability)
- IBM Turbonomic (Resource Optimization)
- IBM Concert (AIOps)