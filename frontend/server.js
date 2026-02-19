// IMPORTANT: Instana must be imported FIRST, before any other modules
import '../shared/instana-instrumentation.js'
import { annotate, trackBusinessMetric, trackOperation, setError } from '../shared/instana-instrumentation.js'

import express from 'express'
import fetch from 'node-fetch'
import CircuitBreaker from 'opossum'
import retry from 'async-retry'
import winston from 'winston'
import promClient from 'prom-client'
import { randomUUID } from 'crypto'

const app = express()
app.use(express.json())

// ============================================================================
// STRUCTURED LOGGING SETUP
// ============================================================================
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'frontend' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
})

// Correlation ID middleware
app.use((req, res, next) => {
  const correlationId = req.headers['x-correlation-id'] || 
                        req.headers['x-request-id'] || 
                        randomUUID()
  req.correlationId = correlationId
  res.setHeader('x-correlation-id', correlationId)
  
  // Propagate trace headers
  req.traceHeaders = {
    'x-correlation-id': correlationId,
    'x-request-id': correlationId
  }
  
  const traceHeadersToProp = ['x-trace-id', 'x-b3-traceid', 'x-b3-spanid', 'traceparent']
  traceHeadersToProp.forEach(h => {
    if (req.headers[h]) {
      req.traceHeaders[h] = req.headers[h]
    }
  })
  
  next()
})

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now()
  
  res.on('finish', () => {
    const duration = Date.now() - start
    logger.info('HTTP Request', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      userAgent: req.headers['user-agent']
    })
  })
  
  next()
})

// ============================================================================
// PROMETHEUS METRICS SETUP
// ============================================================================
const register = new promClient.Registry()
promClient.collectDefaultMetrics({ register })

// HTTP request duration histogram
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5]
})

// HTTP request counter
const httpRequestTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
})

// Business metrics
const checkoutTotal = new promClient.Counter({
  name: 'checkout_total',
  help: 'Total number of checkout attempts',
  labelNames: ['status']
})

const checkoutDuration = new promClient.Histogram({
  name: 'checkout_duration_seconds',
  help: 'Duration of checkout process in seconds',
  buckets: [0.5, 1, 2, 5, 10]
})

// Circuit breaker metrics
const circuitBreakerState = new promClient.Gauge({
  name: 'circuit_breaker_state',
  help: 'Circuit breaker state (0=closed, 1=open, 2=half-open)',
  labelNames: ['service']
})

const circuitBreakerFailures = new promClient.Counter({
  name: 'circuit_breaker_failures_total',
  help: 'Total number of circuit breaker failures',
  labelNames: ['service']
})

// Retry metrics
const retryAttempts = new promClient.Counter({
  name: 'retry_attempts_total',
  help: 'Total number of retry attempts',
  labelNames: ['service', 'success']
})

register.registerMetric(httpRequestDuration)
register.registerMetric(httpRequestTotal)
register.registerMetric(checkoutTotal)
register.registerMetric(checkoutDuration)
register.registerMetric(circuitBreakerState)
register.registerMetric(circuitBreakerFailures)
register.registerMetric(retryAttempts)

// Metrics middleware
app.use((req, res, next) => {
  const start = Date.now()
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000
    const route = req.route ? req.route.path : req.path
    
    httpRequestDuration.observe(
      { method: req.method, route, status_code: res.statusCode },
      duration
    )
    
    httpRequestTotal.inc({
      method: req.method,
      route,
      status_code: res.statusCode
    })
  })
  
  next()
})

// ============================================================================
// SERVICE CONFIGURATION
// ============================================================================
const CATALOG_URL = process.env.CATALOG_URL || 'http://catalog-svc:80'
const CART_URL = process.env.CART_URL || 'http://cart-svc:80'
const PAYMENT_URL = process.env.PAYMENT_URL || 'http://payment-svc:80'
const ORDER_URL = process.env.ORDER_URL || 'http://order-svc:80'

// ============================================================================
// RETRY LOGIC WITH EXPONENTIAL BACKOFF
// ============================================================================
async function fetchWithRetry(url, options = {}, serviceName = 'unknown') {
  return await retry(
    async (bail, attempt) => {
      try {
        logger.debug('Attempting request', {
          service: serviceName,
          url,
          attempt
        })
        
        const response = await fetch(url, {
          ...options,
          timeout: 5000
        })
        
        // Don't retry client errors (4xx)
        if (response.status >= 400 && response.status < 500) {
          const error = new Error(`Client error: ${response.status}`)
          error.statusCode = response.status
          bail(error)
          return
        }
        
        // Retry server errors (5xx)
        if (response.status >= 500) {
          retryAttempts.inc({ service: serviceName, success: 'false' })
          throw new Error(`Server error: ${response.status}`)
        }
        
        if (attempt > 1) {
          retryAttempts.inc({ service: serviceName, success: 'true' })
        }
        
        return response
      } catch (error) {
        logger.warn('Request failed', {
          service: serviceName,
          url,
          attempt,
          error: error.message
        })
        throw error
      }
    },
    {
      retries: 3,
      factor: 2,
      minTimeout: 100,
      maxTimeout: 1000,
      onRetry: (error, attempt) => {
        logger.info('Retrying request', {
          service: serviceName,
          attempt,
          error: error.message
        })
      }
    }
  )
}

// ============================================================================
// CIRCUIT BREAKERS
// ============================================================================
const circuitBreakerOptions = {
  timeout: 5000,
  errorThresholdPercentage: 50,
  resetTimeout: 30000,
  rollingCountTimeout: 10000,
  rollingCountBuckets: 10
}

// Payment service circuit breaker
async function callPaymentService(url, options, correlationId) {
  logger.debug('Calling payment service', { correlationId, url })
  const response = await fetchWithRetry(url, options, 'payment-svc')
  return await response.json()
}

const paymentBreaker = new CircuitBreaker(callPaymentService, {
  ...circuitBreakerOptions,
  name: 'payment-svc'
})

paymentBreaker.fallback((url, options, correlationId) => {
  logger.error('Payment circuit breaker fallback triggered', { correlationId })
  circuitBreakerFailures.inc({ service: 'payment-svc' })
  return {
    error: 'PAYMENT_SERVICE_UNAVAILABLE',
    message: 'Payment service is temporarily unavailable. Please try again later.'
  }
})

paymentBreaker.on('open', () => {
  logger.warn('Payment circuit breaker opened')
  circuitBreakerState.set({ service: 'payment-svc' }, 1)
})

paymentBreaker.on('halfOpen', () => {
  logger.info('Payment circuit breaker half-open')
  circuitBreakerState.set({ service: 'payment-svc' }, 2)
})

paymentBreaker.on('close', () => {
  logger.info('Payment circuit breaker closed')
  circuitBreakerState.set({ service: 'payment-svc' }, 0)
})

// Order service circuit breaker
async function callOrderService(url, options, correlationId) {
  logger.debug('Calling order service', { correlationId, url })
  const response = await fetchWithRetry(url, options, 'order-svc')
  return await response.json()
}

const orderBreaker = new CircuitBreaker(callOrderService, {
  ...circuitBreakerOptions,
  name: 'order-svc'
})

orderBreaker.fallback((url, options, correlationId) => {
  logger.error('Order circuit breaker fallback triggered', { correlationId })
  circuitBreakerFailures.inc({ service: 'order-svc' })
  return {
    error: 'ORDER_SERVICE_UNAVAILABLE',
    message: 'Order service is temporarily unavailable. Please try again later.'
  }
})

orderBreaker.on('open', () => {
  logger.warn('Order circuit breaker opened')
  circuitBreakerState.set({ service: 'order-svc' }, 1)
})

orderBreaker.on('halfOpen', () => {
  logger.info('Order circuit breaker half-open')
  circuitBreakerState.set({ service: 'order-svc' }, 2)
})

orderBreaker.on('close', () => {
  logger.info('Order circuit breaker closed')
  circuitBreakerState.set({ service: 'order-svc' }, 0)
})

// ============================================================================
// ROUTES
// ============================================================================

// Health check
app.get('/health', (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    circuitBreakers: {
      payment: {
        state: paymentBreaker.opened ? 'open' : paymentBreaker.halfOpen ? 'half-open' : 'closed',
        stats: paymentBreaker.stats
      },
      order: {
        state: orderBreaker.opened ? 'open' : orderBreaker.halfOpen ? 'half-open' : 'closed',
        stats: orderBreaker.stats
      }
    }
  }
  res.json(health)
})

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

// Home page - catalog
app.get('/', async (req, res) => {
  try {
    logger.info('Fetching catalog', { correlationId: req.correlationId })
    
    const response = await fetchWithRetry(
      CATALOG_URL + '/api/v1/products',
      {
        headers: {
          ...req.traceHeaders,
          'content-type': 'application/json'
        }
      },
      'catalog-svc'
    )
    
    const products = await response.json()
    
    logger.info('Catalog fetched successfully', {
      correlationId: req.correlationId,
      productCount: products.length
    })
    
    res.send(`<h1>Resilience Demo Shop</h1><pre>${JSON.stringify(products, null, 2)}</pre>`)
  } catch (error) {
    logger.error('Failed to fetch catalog', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack
    })
    
    res.status(503).send('<h1>Service Unavailable</h1><p>Unable to load catalog</p>')
  }
})

// Checkout endpoint
app.post('/checkout', async (req, res) => {
  const checkoutStart = Date.now()
  const { cartId = 'demo-cart', amount = 19.99, currency = 'USD' } = req.body || {}
  
  logger.info('Checkout started', {
    correlationId: req.correlationId,
    cartId,
    amount,
    currency
  })
  
  try {
    // Call payment service with circuit breaker
    const auth = await paymentBreaker.fire(
      PAYMENT_URL + '/api/v1/payments/authorize',
      {
        method: 'POST',
        headers: {
          ...req.traceHeaders,
          'content-type': 'application/json'
        },
        body: JSON.stringify({ cartId, amount, currency })
      },
      req.correlationId
    )
    
    if (auth.error) {
      logger.warn('Payment authorization failed', {
        correlationId: req.correlationId,
        error: auth.error,
        cartId
      })
      
      checkoutTotal.inc({ status: 'payment_failed' })
      checkoutDuration.observe((Date.now() - checkoutStart) / 1000)
      
      return res.status(502).json(auth)
    }
    
    logger.info('Payment authorized', {
      correlationId: req.correlationId,
      authId: auth.authId,
      cartId
    })
    
    // Call order service with circuit breaker
    const order = await orderBreaker.fire(
      ORDER_URL + '/api/v1/orders',
      {
        method: 'POST',
        headers: {
          ...req.traceHeaders,
          'content-type': 'application/json'
        },
        body: JSON.stringify({ authId: auth.authId, cartId, amount })
      },
      req.correlationId
    )
    
    if (order.error) {
      logger.warn('Order creation failed', {
        correlationId: req.correlationId,
        error: order.error,
        cartId,
        authId: auth.authId
      })
      
      checkoutTotal.inc({ status: 'order_failed' })
      checkoutDuration.observe((Date.now() - checkoutStart) / 1000)
      
      return res.status(502).json({ auth, order })
    }
    
    logger.info('Checkout completed successfully', {
      correlationId: req.correlationId,
      orderId: order.orderId,
      cartId,
      amount
    })
    
    checkoutTotal.inc({ status: 'success' })
    checkoutDuration.observe((Date.now() - checkoutStart) / 1000)
    
    res.json({ auth, order })
  } catch (error) {
    logger.error('Checkout failed', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      cartId
    })
    
    checkoutTotal.inc({ status: 'error' })
    checkoutDuration.observe((Date.now() - checkoutStart) / 1000)
    
    res.status(500).json({
      error: 'CHECKOUT_FAILED',
      message: 'An error occurred during checkout. Please try again.'
    })
  }
})

// ============================================================================
// START SERVER
// ============================================================================
const port = process.env.PORT || 8080
app.listen(port, () => {
  logger.info('Frontend service started', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: logger.level
  })
  console.log(`Frontend listening on port ${port}`)
})

export default app

// Made with Bob
