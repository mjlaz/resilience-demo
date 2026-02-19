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
  defaultMeta: { service: 'cart-svc' },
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

// Cart-specific metrics
const cartOperationsTotal = new promClient.Counter({
  name: 'cart_operations_total',
  help: 'Total number of cart operations',
  labelNames: ['operation', 'status']
})

const cartItemsTotal = new promClient.Gauge({
  name: 'cart_items_total',
  help: 'Total number of items across all carts'
})

const cartSizeHistogram = new promClient.Histogram({
  name: 'cart_size',
  help: 'Distribution of cart sizes (number of items)',
  buckets: [1, 2, 5, 10, 20, 50]
})

const cartSubtotalHistogram = new promClient.Histogram({
  name: 'cart_subtotal',
  help: 'Distribution of cart subtotals',
  buckets: [10, 50, 100, 500, 1000, 5000]
})

const activeCartsGauge = new promClient.Gauge({
  name: 'active_carts',
  help: 'Number of active carts'
})

register.registerMetric(httpRequestDuration)
register.registerMetric(httpRequestTotal)
register.registerMetric(cartOperationsTotal)
register.registerMetric(cartItemsTotal)
register.registerMetric(cartSizeHistogram)
register.registerMetric(cartSubtotalHistogram)
register.registerMetric(activeCartsGauge)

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
// CART DATA STORE
// ============================================================================
const carts = new Map()

// Update metrics helper
function updateCartMetrics() {
  activeCartsGauge.set(carts.size)
  
  let totalItems = 0
  carts.forEach(cart => {
    totalItems += cart.items.length
  })
  cartItemsTotal.set(totalItems)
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
    stats: {
      activeCarts: carts.size,
      totalItems: Array.from(carts.values()).reduce((sum, cart) => sum + cart.items.length, 0)
    }
  }
  res.json(health)
})

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

// Add item to cart
app.post('/api/v1/carts/:id/items', (req, res) => {
  const cartId = req.params.id
  const { productId, qty = 1, price = 10 } = req.body
  
  logger.info('Adding item to cart', {
    correlationId: req.correlationId,
    cartId,
    productId,
    qty,
    price
  })
  
  try {
    // Get or create cart
    const cart = carts.get(cartId) || { 
      cartId, 
      items: [], 
      subtotal: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    
    // Add item
    cart.items.push({ 
      productId, 
      qty,
      price,
      addedAt: new Date().toISOString()
    })
    
    // Update subtotal
    cart.subtotal += price * qty
    cart.updatedAt = new Date().toISOString()
    
    // Save cart
    carts.set(cartId, cart)
    
    // Update metrics
    cartOperationsTotal.inc({ operation: 'add_item', status: 'success' })
    cartSizeHistogram.observe(cart.items.length)
    cartSubtotalHistogram.observe(cart.subtotal)
    updateCartMetrics()
    
    logger.info('Item added to cart successfully', {
      correlationId: req.correlationId,
      cartId,
      productId,
      itemCount: cart.items.length,
      subtotal: cart.subtotal
    })
    
    res.json(cart)
  } catch (error) {
    logger.error('Failed to add item to cart', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      cartId,
      productId
    })
    
    cartOperationsTotal.inc({ operation: 'add_item', status: 'error' })
    
    res.status(500).json({
      error: 'CART_ERROR',
      message: 'Failed to add item to cart'
    })
  }
})

// Get cart
app.get('/api/v1/carts/:id', (req, res) => {
  const cartId = req.params.id
  
  logger.debug('Fetching cart', {
    correlationId: req.correlationId,
    cartId
  })
  
  try {
    const cart = carts.get(cartId) || { 
      cartId, 
      items: [], 
      subtotal: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    
    cartOperationsTotal.inc({ operation: 'get_cart', status: 'success' })
    
    logger.info('Cart fetched successfully', {
      correlationId: req.correlationId,
      cartId,
      itemCount: cart.items.length,
      subtotal: cart.subtotal
    })
    
    res.json(cart)
  } catch (error) {
    logger.error('Failed to fetch cart', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      cartId
    })
    
    cartOperationsTotal.inc({ operation: 'get_cart', status: 'error' })
    
    res.status(500).json({
      error: 'CART_ERROR',
      message: 'Failed to fetch cart'
    })
  }
})

// Remove item from cart
app.delete('/api/v1/carts/:id/items/:itemIndex', (req, res) => {
  const cartId = req.params.id
  const itemIndex = parseInt(req.params.itemIndex)
  
  logger.info('Removing item from cart', {
    correlationId: req.correlationId,
    cartId,
    itemIndex
  })
  
  try {
    const cart = carts.get(cartId)
    
    if (!cart) {
      logger.warn('Cart not found', {
        correlationId: req.correlationId,
        cartId
      })
      
      cartOperationsTotal.inc({ operation: 'remove_item', status: 'not_found' })
      return res.status(404).json({ error: 'CART_NOT_FOUND' })
    }
    
    if (itemIndex < 0 || itemIndex >= cart.items.length) {
      logger.warn('Invalid item index', {
        correlationId: req.correlationId,
        cartId,
        itemIndex,
        itemCount: cart.items.length
      })
      
      cartOperationsTotal.inc({ operation: 'remove_item', status: 'invalid_index' })
      return res.status(400).json({ error: 'INVALID_ITEM_INDEX' })
    }
    
    // Remove item and update subtotal
    const removedItem = cart.items.splice(itemIndex, 1)[0]
    cart.subtotal -= removedItem.price * removedItem.qty
    cart.updatedAt = new Date().toISOString()
    
    // Update metrics
    cartOperationsTotal.inc({ operation: 'remove_item', status: 'success' })
    cartSizeHistogram.observe(cart.items.length)
    cartSubtotalHistogram.observe(cart.subtotal)
    updateCartMetrics()
    
    logger.info('Item removed from cart successfully', {
      correlationId: req.correlationId,
      cartId,
      removedItem,
      itemCount: cart.items.length,
      subtotal: cart.subtotal
    })
    
    res.json(cart)
  } catch (error) {
    logger.error('Failed to remove item from cart', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      cartId,
      itemIndex
    })
    
    cartOperationsTotal.inc({ operation: 'remove_item', status: 'error' })
    
    res.status(500).json({
      error: 'CART_ERROR',
      message: 'Failed to remove item from cart'
    })
  }
})

// Clear cart
app.delete('/api/v1/carts/:id', (req, res) => {
  const cartId = req.params.id
  
  logger.info('Clearing cart', {
    correlationId: req.correlationId,
    cartId
  })
  
  try {
    const existed = carts.has(cartId)
    carts.delete(cartId)
    
    cartOperationsTotal.inc({ operation: 'clear_cart', status: 'success' })
    updateCartMetrics()
    
    logger.info('Cart cleared successfully', {
      correlationId: req.correlationId,
      cartId,
      existed
    })
    
    res.json({ 
      success: true, 
      cartId,
      message: 'Cart cleared'
    })
  } catch (error) {
    logger.error('Failed to clear cart', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      cartId
    })
    
    cartOperationsTotal.inc({ operation: 'clear_cart', status: 'error' })
    
    res.status(500).json({
      error: 'CART_ERROR',
      message: 'Failed to clear cart'
    })
  }
})

// Admin endpoint - get all carts
app.get('/api/v1/admin/carts', (req, res) => {
  logger.info('Fetching all carts', {
    correlationId: req.correlationId
  })
  
  const allCarts = Array.from(carts.values())
  
  res.json({
    count: allCarts.length,
    carts: allCarts
  })
})

// ============================================================================
// START SERVER
// ============================================================================
const port = process.env.PORT || 8080
app.listen(port, () => {
  logger.info('Cart service started', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: logger.level
  })
  console.log(`cart-svc listening on ${port}`)
})

export default app

// Made with Bob
