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
  defaultMeta: { service: 'order-svc' },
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

// Order-specific metrics
const orderCreationTotal = new promClient.Counter({
  name: 'order_creation_total',
  help: 'Total number of order creation attempts',
  labelNames: ['status']
})

const orderCreationDuration = new promClient.Histogram({
  name: 'order_creation_duration_seconds',
  help: 'Duration of order creation in seconds',
  buckets: [0.1, 0.5, 1, 2, 5]
})

const orderAmountHistogram = new promClient.Histogram({
  name: 'order_amount',
  help: 'Order amount distribution',
  buckets: [10, 50, 100, 500, 1000, 5000]
})

const totalOrdersGauge = new promClient.Gauge({
  name: 'total_orders',
  help: 'Total number of orders created'
})

register.registerMetric(httpRequestDuration)
register.registerMetric(httpRequestTotal)
register.registerMetric(orderCreationTotal)
register.registerMetric(orderCreationDuration)
register.registerMetric(orderAmountHistogram)
register.registerMetric(totalOrdersGauge)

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
// ORDER DATA STORE
// ============================================================================
const orders = new Map()
let orderCount = 0

// ============================================================================
// ROUTES
// ============================================================================

// Health check
app.get('/health', (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    stats: {
      totalOrders: orders.size,
      ordersCreated: orderCount
    }
  }
  res.json(health)
})

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

// Create order
app.post('/api/v1/orders', (req, res) => {
  const orderStart = Date.now()
  const { authId, cartId, amount = 0 } = req.body || {}
  
  logger.info('Order creation started', {
    correlationId: req.correlationId,
    authId,
    cartId,
    amount
  })
  
  try {
    // Validate input
    if (!authId) {
      logger.warn('Order creation failed - missing authId', {
        correlationId: req.correlationId,
        cartId
      })
      
      orderCreationTotal.inc({ status: 'validation_error' })
      orderCreationDuration.observe((Date.now() - orderStart) / 1000)
      
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'authId is required'
      })
    }
    
    // Create order
    const orderId = uuidv4()
    const order = {
      orderId,
      authId,
      cartId,
      total: amount,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    
    // Store order
    orders.set(orderId, order)
    orderCount++
    
    // Update metrics
    orderCreationTotal.inc({ status: 'success' })
    orderCreationDuration.observe((Date.now() - orderStart) / 1000)
    orderAmountHistogram.observe(amount)
    totalOrdersGauge.set(orders.size)
    
    logger.info('Order created successfully', {
      correlationId: req.correlationId,
      orderId,
      authId,
      cartId,
      amount,
      status: 'CONFIRMED'
    })
    
    res.json(order)
  } catch (error) {
    logger.error('Order creation failed', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      authId,
      cartId,
      amount
    })
    
    orderCreationTotal.inc({ status: 'error' })
    orderCreationDuration.observe((Date.now() - orderStart) / 1000)
    
    res.status(500).json({
      error: 'ORDER_ERROR',
      message: 'Failed to create order'
    })
  }
})

// Get order by ID
app.get('/api/v1/orders/:id', (req, res) => {
  const orderId = req.params.id
  
  logger.debug('Fetching order', {
    correlationId: req.correlationId,
    orderId
  })
  
  try {
    const order = orders.get(orderId)
    
    if (!order) {
      logger.warn('Order not found', {
        correlationId: req.correlationId,
        orderId
      })
      
      return res.status(404).json({
        error: 'ORDER_NOT_FOUND',
        message: 'Order not found'
      })
    }
    
    logger.info('Order fetched successfully', {
      correlationId: req.correlationId,
      orderId,
      status: order.status
    })
    
    res.json(order)
  } catch (error) {
    logger.error('Failed to fetch order', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      orderId
    })
    
    res.status(500).json({
      error: 'ORDER_ERROR',
      message: 'Failed to fetch order'
    })
  }
})

// Get all orders (admin)
app.get('/api/v1/admin/orders', (req, res) => {
  logger.info('Fetching all orders', {
    correlationId: req.correlationId
  })
  
  const allOrders = Array.from(orders.values())
  
  res.json({
    count: allOrders.length,
    orders: allOrders
  })
})

// Update order status
app.patch('/api/v1/orders/:id/status', (req, res) => {
  const orderId = req.params.id
  const { status } = req.body || {}
  
  logger.info('Updating order status', {
    correlationId: req.correlationId,
    orderId,
    newStatus: status
  })
  
  try {
    const order = orders.get(orderId)
    
    if (!order) {
      logger.warn('Order not found', {
        correlationId: req.correlationId,
        orderId
      })
      
      return res.status(404).json({
        error: 'ORDER_NOT_FOUND',
        message: 'Order not found'
      })
    }
    
    const oldStatus = order.status
    order.status = status
    order.updatedAt = new Date().toISOString()
    
    logger.info('Order status updated successfully', {
      correlationId: req.correlationId,
      orderId,
      oldStatus,
      newStatus: status
    })
    
    res.json(order)
  } catch (error) {
    logger.error('Failed to update order status', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      orderId,
      status
    })
    
    res.status(500).json({
      error: 'ORDER_ERROR',
      message: 'Failed to update order status'
    })
  }
})

// ============================================================================
// START SERVER
// ============================================================================
const port = process.env.PORT || 8080
app.listen(port, () => {
  logger.info('Order service started', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: logger.level
  })
  console.log(`order-svc listening on ${port}`)
})

export default app

// Made with Bob
