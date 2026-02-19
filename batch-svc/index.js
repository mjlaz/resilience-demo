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
  defaultMeta: { service: 'batch-svc' },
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

// Batch-specific metrics
const batchModeGauge = new promClient.Gauge({
  name: 'batch_mode',
  help: 'Current batch mode (0=idle, 1=periodic)',
  labelNames: ['mode']
})

const cpuBurnCyclesTotal = new promClient.Counter({
  name: 'cpu_burn_cycles_total',
  help: 'Total number of CPU burn cycles executed'
})

const cpuBurnDuration = new promClient.Histogram({
  name: 'cpu_burn_duration_seconds',
  help: 'Duration of CPU burn cycles in seconds',
  buckets: [0.5, 1, 2, 5, 10]
})

const modeChangesTotal = new promClient.Counter({
  name: 'mode_changes_total',
  help: 'Total number of mode changes',
  labelNames: ['from_mode', 'to_mode']
})

register.registerMetric(httpRequestDuration)
register.registerMetric(httpRequestTotal)
register.registerMetric(batchModeGauge)
register.registerMetric(cpuBurnCyclesTotal)
register.registerMetric(cpuBurnDuration)
register.registerMetric(modeChangesTotal)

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
// BATCH JOB STATE
// ============================================================================
let mode = 'idle'
let cycleCount = 0
let lastCycleTime = null

// Update mode metrics
function updateModeMetrics() {
  batchModeGauge.set({ mode: 'idle' }, mode === 'idle' ? 1 : 0)
  batchModeGauge.set({ mode: 'periodic' }, mode === 'periodic' ? 1 : 0)
}

updateModeMetrics()

// CPU burn function
function cpuBurn(seconds = 1) {
  const start = Date.now()
  const end = start + seconds * 1000
  
  logger.debug('Starting CPU burn', {
    seconds,
    mode
  })
  
  while (Date.now() < end) {
    Math.sqrt(Math.random() * 99999)
  }
  
  const actualDuration = (Date.now() - start) / 1000
  
  cpuBurnCyclesTotal.inc()
  cpuBurnDuration.observe(actualDuration)
  cycleCount++
  lastCycleTime = new Date().toISOString()
  
  logger.info('CPU burn cycle completed', {
    seconds,
    actualDuration,
    cycleCount,
    mode
  })
}

// Periodic CPU burn interval
setInterval(() => {
  if (mode === 'periodic') {
    logger.debug('Executing periodic CPU burn')
    cpuBurn(2)
  }
}, 5000)

// ============================================================================
// ROUTES
// ============================================================================

// Health check
app.get('/health', (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    batch: {
      mode,
      cycleCount,
      lastCycleTime
    }
  }
  res.json(health)
})

// Legacy health check endpoint
app.get('/healthz', (req, res) => {
  res.send('ok')
})

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

// Set batch mode
app.post('/api/v1/admin/mode', (req, res) => {
  const newMode = req.body?.mode || 'idle'
  const oldMode = mode
  
  logger.info('Changing batch mode', {
    correlationId: req.correlationId,
    oldMode,
    newMode
  })
  
  try {
    if (!['idle', 'periodic'].includes(newMode)) {
      logger.warn('Invalid mode requested', {
        correlationId: req.correlationId,
        requestedMode: newMode
      })
      
      return res.status(400).json({
        error: 'INVALID_MODE',
        message: 'Mode must be either "idle" or "periodic"',
        validModes: ['idle', 'periodic']
      })
    }
    
    mode = newMode
    updateModeMetrics()
    
    if (oldMode !== newMode) {
      modeChangesTotal.inc({ from_mode: oldMode, to_mode: newMode })
    }
    
    logger.info('Batch mode changed successfully', {
      correlationId: req.correlationId,
      oldMode,
      newMode,
      cycleCount
    })
    
    res.json({ 
      mode,
      previousMode: oldMode,
      cycleCount,
      lastCycleTime,
      message: `Batch mode set to ${mode}`
    })
  } catch (error) {
    logger.error('Failed to change batch mode', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      requestedMode: newMode
    })
    
    res.status(500).json({
      error: 'MODE_CHANGE_ERROR',
      message: 'Failed to change batch mode'
    })
  }
})

// Get current mode
app.get('/api/v1/admin/mode', (req, res) => {
  logger.debug('Fetching current mode', {
    correlationId: req.correlationId
  })
  
  res.json({
    mode,
    cycleCount,
    lastCycleTime,
    uptime: process.uptime()
  })
})

// Trigger manual CPU burn
app.post('/api/v1/admin/burn', (req, res) => {
  const { seconds = 2 } = req.body || {}
  
  logger.info('Manual CPU burn triggered', {
    correlationId: req.correlationId,
    seconds
  })
  
  try {
    if (seconds < 0.1 || seconds > 10) {
      logger.warn('Invalid burn duration', {
        correlationId: req.correlationId,
        seconds
      })
      
      return res.status(400).json({
        error: 'INVALID_DURATION',
        message: 'Duration must be between 0.1 and 10 seconds'
      })
    }
    
    const start = Date.now()
    cpuBurn(seconds)
    const actualDuration = (Date.now() - start) / 1000
    
    logger.info('Manual CPU burn completed', {
      correlationId: req.correlationId,
      requestedSeconds: seconds,
      actualDuration
    })
    
    res.json({
      success: true,
      requestedSeconds: seconds,
      actualDuration,
      cycleCount,
      message: 'CPU burn completed'
    })
  } catch (error) {
    logger.error('Manual CPU burn failed', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      seconds
    })
    
    res.status(500).json({
      error: 'BURN_ERROR',
      message: 'Failed to execute CPU burn'
    })
  }
})

// Reset statistics
app.post('/api/v1/admin/reset', (req, res) => {
  logger.info('Resetting batch statistics', {
    correlationId: req.correlationId,
    oldCycleCount: cycleCount
  })
  
  const oldCycleCount = cycleCount
  cycleCount = 0
  lastCycleTime = null
  
  logger.info('Batch statistics reset', {
    correlationId: req.correlationId,
    oldCycleCount
  })
  
  res.json({
    success: true,
    message: 'Statistics reset',
    previousCycleCount: oldCycleCount
  })
})

// ============================================================================
// START SERVER
// ============================================================================
const port = process.env.PORT || 8080
app.listen(port, () => {
  logger.info('Batch service started', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: logger.level,
    initialMode: mode
  })
  console.log(`batch-svc listening on ${port}`)
})

export default app

// Made with Bob
