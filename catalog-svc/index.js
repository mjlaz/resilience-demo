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
  defaultMeta: { service: 'catalog-svc' },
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

// Catalog-specific metrics
const productViewsTotal = new promClient.Counter({
  name: 'product_views_total',
  help: 'Total number of product catalog views'
})

const productSearchTotal = new promClient.Counter({
  name: 'product_search_total',
  help: 'Total number of product searches',
  labelNames: ['status']
})

const catalogSizeGauge = new promClient.Gauge({
  name: 'catalog_size',
  help: 'Number of products in catalog'
})

const lowInventoryGauge = new promClient.Gauge({
  name: 'low_inventory_products',
  help: 'Number of products with low inventory'
})

register.registerMetric(httpRequestDuration)
register.registerMetric(httpRequestTotal)
register.registerMetric(productViewsTotal)
register.registerMetric(productSearchTotal)
register.registerMetric(catalogSizeGauge)
register.registerMetric(lowInventoryGauge)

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
// PRODUCT CATALOG
// ============================================================================

// Allowed image domains for security
const ALLOWED_IMAGE_DOMAINS = [
  'images.unsplash.com',
  'cdn.example.com'
]

// Validate image URL
function isValidImageUrl(url) {
  try {
    const urlObj = new URL(url)
    return ALLOWED_IMAGE_DOMAINS.includes(urlObj.hostname)
  } catch {
    return false
  }
}

const products = new Map([
  ['p-1001', { id: 'p-1001', name: 'Sneaker', price: 99.95, inventory: 150, category: 'footwear', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop' }],
  ['p-1002', { id: 'p-1002', name: 'Backpack', price: 59.90, inventory: 80, category: 'accessories', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop' }],
  ['p-1003', { id: 'p-1003', name: 'T-Shirt', price: 29.99, inventory: 200, category: 'clothing', image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&h=400&fit=crop' }],
  ['p-1004', { id: 'p-1004', name: 'Jeans', price: 79.95, inventory: 120, category: 'clothing', image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&h=400&fit=crop' }],
  ['p-1005', { id: 'p-1005', name: 'Watch', price: 199.99, inventory: 45, category: 'accessories', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&h=400&fit=crop' }]
])

// Validate all product images on startup
products.forEach((product, id) => {
  if (product.image && !isValidImageUrl(product.image)) {
    logger.warn('Invalid image URL detected', { productId: id, imageUrl: product.image })
    delete product.image
  }
})

// Update metrics on startup
function updateCatalogMetrics() {
  catalogSizeGauge.set(products.size)
  
  let lowInventoryCount = 0
  products.forEach(product => {
    if (product.inventory < 50) {
      lowInventoryCount++
    }
  })
  lowInventoryGauge.set(lowInventoryCount)
}

updateCatalogMetrics()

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
      totalProducts: products.size,
      lowInventoryProducts: Array.from(products.values()).filter(p => p.inventory < 50).length
    }
  }
  res.json(health)
})

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType)
  res.end(await register.metrics())
})

// Get all products
app.get('/api/v1/products', (req, res) => {
  const operation = trackOperation('catalog.list', { correlationId: req.correlationId })
  
  logger.info('Fetching product catalog', {
    correlationId: req.correlationId
  })
  
  try {
    const productList = Array.from(products.values())
    
    productViewsTotal.inc()
    
    // Track business metrics
    annotate('catalog.product_count', productList.length)
    trackBusinessMetric('catalog.view', productList.length, {
      correlationId: req.correlationId
    })
    
    logger.info('Product catalog fetched successfully', {
      correlationId: req.correlationId,
      productCount: productList.length
    })
    
    operation.end(true, { productCount: productList.length })
    res.json(productList)
  } catch (error) {
    logger.error('Failed to fetch product catalog', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack
    })
    
    setError(error)
    operation.end(false, { error: error.message })
    
    res.status(500).json({
      error: 'CATALOG_ERROR',
      message: 'Failed to fetch product catalog'
    })
  }
})

// Get product by ID
app.get('/api/v1/products/:id', (req, res) => {
  const productId = req.params.id
  
  logger.debug('Fetching product', {
    correlationId: req.correlationId,
    productId
  })
  
  try {
    const product = products.get(productId)
    
    if (!product) {
      logger.warn('Product not found', {
        correlationId: req.correlationId,
        productId
      })
      
      productSearchTotal.inc({ status: 'not_found' })
      
      return res.status(404).json({
        error: 'PRODUCT_NOT_FOUND',
        message: 'Product not found'
      })
    }
    
    productSearchTotal.inc({ status: 'success' })
    
    logger.info('Product fetched successfully', {
      correlationId: req.correlationId,
      productId,
      productName: product.name
    })
    
    res.json(product)
  } catch (error) {
    logger.error('Failed to fetch product', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      productId
    })
    
    productSearchTotal.inc({ status: 'error' })
    
    res.status(500).json({
      error: 'CATALOG_ERROR',
      message: 'Failed to fetch product'
    })
  }
})

// Search products
app.get('/api/v1/products/search/:query', (req, res) => {
  const query = req.params.query.toLowerCase()
  
  logger.info('Searching products', {
    correlationId: req.correlationId,
    query
  })
  
  try {
    const results = Array.from(products.values()).filter(product => 
      product.name.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query)
    )
    
    productSearchTotal.inc({ status: 'success' })
    
    logger.info('Product search completed', {
      correlationId: req.correlationId,
      query,
      resultCount: results.length
    })
    
    res.json({
      query,
      count: results.length,
      results
    })
  } catch (error) {
    logger.error('Product search failed', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      query
    })
    
    productSearchTotal.inc({ status: 'error' })
    
    res.status(500).json({
      error: 'CATALOG_ERROR',
      message: 'Product search failed'
    })
  }
})

// Update product inventory (admin)
app.patch('/api/v1/admin/products/:id/inventory', (req, res) => {
  const productId = req.params.id
  const { inventory } = req.body || {}
  
  logger.info('Updating product inventory', {
    correlationId: req.correlationId,
    productId,
    newInventory: inventory
  })
  
  try {
    const product = products.get(productId)
    
    if (!product) {
      logger.warn('Product not found', {
        correlationId: req.correlationId,
        productId
      })
      
      return res.status(404).json({
        error: 'PRODUCT_NOT_FOUND',
        message: 'Product not found'
      })
    }
    
    const oldInventory = product.inventory
    product.inventory = inventory
    
    updateCatalogMetrics()
    
    logger.info('Product inventory updated successfully', {
      correlationId: req.correlationId,
      productId,
      oldInventory,
      newInventory: inventory
    })
    
    res.json(product)
  } catch (error) {
    logger.error('Failed to update product inventory', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      productId,
      inventory
    })
    
    res.status(500).json({
      error: 'CATALOG_ERROR',
      message: 'Failed to update product inventory'
    })
  }
})

// Add new product (admin)
app.post('/api/v1/admin/products', (req, res) => {
  const { name, price, inventory, category } = req.body || {}
  
  logger.info('Adding new product', {
    correlationId: req.correlationId,
    name,
    price,
    inventory,
    category
  })
  
  try {
    if (!name || !price) {
      logger.warn('Product creation failed - missing required fields', {
        correlationId: req.correlationId,
        name,
        price
      })
      
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'name and price are required'
      })
    }
    
    const productId = `p-${Date.now()}`
    const product = {
      id: productId,
      name,
      price,
      inventory: inventory || 0,
      category: category || 'uncategorized'
    }
    
    products.set(productId, product)
    updateCatalogMetrics()
    
    logger.info('Product added successfully', {
      correlationId: req.correlationId,
      productId,
      name
    })
    
    res.status(201).json(product)
  } catch (error) {
    logger.error('Failed to add product', {
      correlationId: req.correlationId,
      error: error.message,
      stack: error.stack,
      name,
      price
    })
    
    res.status(500).json({
      error: 'CATALOG_ERROR',
      message: 'Failed to add product'
    })
  }
})

// ============================================================================
// START SERVER
// ============================================================================
const port = process.env.PORT || 8080
app.listen(port, () => {
  logger.info('Catalog service started', {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: logger.level,
    productCount: products.size
  })
  console.log(`catalog-svc listening on ${port}`)
})

export default app

// Made with Bob
