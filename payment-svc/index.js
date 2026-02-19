// IMPORTANT: Instana must be imported FIRST, before any other modules
import '../shared/instana-instrumentation.js'
import { annotate, trackBusinessMetric, trackOperation, setError } from '../shared/instana-instrumentation.js'

import express from 'express'
import cors from 'cors'
import { v4 as uuidv4 } from 'uuid'
import winston from 'winston'
import promClient from 'prom-client'

const app = express()
app.use(cors())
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
  defaultMeta: { service: 'payment-svc' },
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
                        uuidv4()
  req.correlationId = correlationId
  res.setHeader('x-correlation-id', correlationId)
  next()
})

// Trace header propagation
app.use((req, res, next) => {
  const headersToProp = ['x-trace-id', 'x-request-id', 'x-b3-traceid', 'x-b3-spanid', 'traceparent']
  res.locals.traceHeaders = {}
  headersToProp.forEach(h => { 
    if (req.headers[h]) res.locals.traceHeaders[h] = req.headers[h] 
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
      duration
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

// Payment-specific metrics
const paymentAuthTotal = new promClient.Counter({
  name: 'payment_authorization_total',
  help: 'Total number of payment authorization attempts',
  labelNames: ['status']
})

const paymentAuthDuration = new promClient.Histogram({
  name: 'payment_authorization_duration_seconds',
  help: 'Duration of payment authorization in seconds',
  buckets: [0.1, 0.5, 1, 2, 5]
})

const paymentAmount = new promClient.Histogram({
  name: 'payment_amount',
  help: 'Payment amount distribution',
  labelNames: ['currency'],
  buckets: [10, 50, 100, 500, 1000, 5000]
})

// Fault injection metrics
const faultInjectionActive = new promClient.Gauge({
  name: 'fault_injection_active',
  help: 'Whether fault injection is active (1=yes, 0=no)',
  labelNames: ['type']
})

const faultInjectionTriggered = new promClient.Counter({
  name: 'fault_injection_triggered_total',
  help: 'Total number of times fault injection was triggered',
  labelNames: ['type']
})

register.registerMetric(httpRequestDuration)
register.registerMetric(httpRequestTotal)
register.registerMetric(paymentAuthTotal)
register.registerMetric(paymentAuthDuration)
register.registerMetric(paymentAmount)
register.registerMetric(faultInjectionActive)
register.registerMetric(faultInjectionTriggered)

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
// FAULT INJECTION STATE
// ============================================================================
let fault = { latencyMs: 0, errorRatePct: 0, cpuBurn: null }

function updateFaultMetrics() {
  faultInjectionActive.set({ type: 'latency' }, fault.latencyMs > 0 ? 1 : 0)
  faultInjectionActive.set({ type: 'error' }, fault.errorRatePct > 0 ? 1 : 0)
  faultInjectionActive.set({ type: 'cpu' }, fault.cpuBurn ? 1 : 0)
}

function burnCpu(seconds = 1) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) Math.sqrt(Math.random() * 99999)
}

// ============================================================================
// ROUTES
// ============================================================================

// Health check
app.get('/health', (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    faultInjection: fault
  }
  res.json(health)
})

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

// Payment authorization endpoint
app.post('/api/v1/payments/authorize', async (req, res) => {
  const authStart = Date.now()
  const { cartId, amount = 0, currency = 'USD' } = req.body || {}
  
  logger.info('Payment authorization started', {
    correlationId: req.correlationId,
    cartId,
    amount,
    currency
  })
  
  try {
    // CPU burn fault injection
    if (fault.cpuBurn?.seconds) {
      logger.debug('Injecting CPU burn', {
        correlationId: req.correlationId,
        seconds: fault.cpuBurn.seconds
      })
      faultInjectionTriggered.inc({ type: 'cpu' })
      burnCpu(fault.cpuBurn.seconds)
    }
    
    // Latency fault injection
    if (fault.latencyMs) {
      logger.debug('Injecting latency', {
        correlationId: req.correlationId,
        latencyMs: fault.latencyMs
      })
      faultInjectionTriggered.inc({ type: 'latency' })
      await new Promise(r => setTimeout(r, fault.latencyMs))
    }
    
    // Error fault injection
    if (Math.random() * 100 < (fault.errorRatePct || 0)) {
      logger.warn('Injecting error', {
        correlationId: req.correlationId,
        errorRatePct: fault.errorRatePct
      })
      faultInjectionTriggered.inc({ type: 'error' })
      
      paymentAuthTotal.inc({ status: 'injected_error' })
      paymentAuthDuration.observe((Date.now() - authStart) / 1000)
      
      return res.status(502).json({ 
        error: 'GATEWAY_ERROR',
        message: 'Payment gateway temporarily unavailable'
      })
    }
    
    // Successful authorization
    const authId = uuidv4()
    
    logger.info('Payment authorized successfully', {
      correlationId: req.correlationId,
      authId,
      cartId,
      amount,
      currency
    })
    
    paymentAuthTotal.inc({ status: 'approved' })
    paymentAuthDuration.observe((Date.now() - authStart) / 1000)
    paymentAmount.observe({ currency }, amount)
    
    return res.json({ 
      authId, 
      status: 'APPROVED', 
      latencyMs: fault.latencyMs || 0, 
      amount,
      currency,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    logger.error('Payment authorization failed', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      cartId,
      amount
    })
    
    paymentAuthTotal.inc({ status: 'error' })
    paymentAuthDuration.observe((Date.now() - authStart) / 1000)
    
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'An error occurred processing the payment'
    })
  }
})

// Admin endpoint - fault injection
app.post('/api/v1/admin/faults', (req, res) => {
  const { latencyMs = 0, errorRatePct = 0, cpuBurn } = req.body || {}
  
  const previousFault = { ...fault }
  fault = { latencyMs, errorRatePct, cpuBurn }
  
  updateFaultMetrics()
  
  logger.info('Fault injection updated', {
    correlationId: req.correlationId,
    previousFault,
    newFault: fault
  })
  
  res.json({ 
    applied: true, 
    fault,
    message: 'Fault injection configuration updated'
  })
})

// Admin endpoint - get current fault configuration
app.get('/api/v1/admin/faults', (req, res) => {
  res.json({ 
    fault,
    active: {
      latency: fault.latencyMs > 0,
      error: fault.errorRatePct > 0,
      cpu: fault.cpuBurn !== null
    }
  })
})

// ============================================================================
// START SERVER
// ============================================================================
const port = process.env.PORT || 8080
app.listen(port, () => {
  logger.info('Payment service started', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: logger.level
  })
  console.log(`payment-svc listening on ${port}`)
})

export default app

// Made with Bob
