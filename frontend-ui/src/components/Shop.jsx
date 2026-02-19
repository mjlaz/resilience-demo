import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ShoppingCart, Package, CreditCard, CheckCircle, Trash2, Plus, Minus, Loader, AlertCircle } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

const API_BASE = 'http://localhost:8080'
const CATALOG_URL = 'http://localhost:8084'
const CART_URL = 'http://localhost:8082'

function Shop() {
  const [products, setProducts] = useState([])
  const [cart, setCart] = useState([])
  const [loading, setLoading] = useState(true)
  const [checkingOut, setCheckingOut] = useState(false)
  const [orderComplete, setOrderComplete] = useState(false)
  const [orderDetails, setOrderDetails] = useState(null)
  const [showCart, setShowCart] = useState(false)

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    try {
      setLoading(true)
      // Fetch directly from catalog service
      const response = await axios.get(`${CATALOG_URL}/api/v1/products`, {
        timeout: 5000,
        headers: {
          'x-correlation-id': `shop-${Date.now()}`
        }
      })
      
      setProducts(response.data)
      setLoading(false)
      toast.success('Products loaded successfully!')
    } catch (error) {
      console.error('Error fetching products:', error)
      toast.error('Failed to load products from catalog service')
      setLoading(false)
      
      // Fallback products with images
      setProducts([
        { id: 'p-1001', name: 'Sneaker', price: 99.95, inventory: 150, category: 'footwear', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop' },
        { id: 'p-1002', name: 'Backpack', price: 59.90, inventory: 80, category: 'accessories', image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop' },
        { id: 'p-1003', name: 'T-Shirt', price: 29.99, inventory: 200, category: 'clothing', image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&h=400&fit=crop' },
        { id: 'p-1004', name: 'Jeans', price: 79.95, inventory: 120, category: 'clothing', image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&h=400&fit=crop' },
        { id: 'p-1005', name: 'Watch', price: 199.99, inventory: 45, category: 'accessories', image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&h=400&fit=crop' }
      ])
    }
  }

  const addToCart = async (product) => {
    try {
      // Add to local cart state immediately for better UX
      const existingItem = cart.find(item => item.id === product.id)
      
      if (existingItem) {
        setCart(cart.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ))
        toast.success(`Added another ${product.name} to cart`)
      } else {
        setCart([...cart, { ...product, quantity: 1 }])
        toast.success(`${product.name} added to cart`)
      }

      // Sync with cart microservice in background
      const cartId = localStorage.getItem('cartId') || `cart-${Date.now()}`
      localStorage.setItem('cartId', cartId)
      
      await axios.post(`${CART_URL}/api/v1/carts/${cartId}/items`, {
        productId: product.id,
        qty: 1,
        price: product.price
      }, {
        headers: {
          'x-correlation-id': `add-to-cart-${Date.now()}`
        }
      })
    } catch (error) {
      console.error('Error syncing cart with service:', error)
      // Don't show error to user since local cart still works
    }
  }

  const removeFromCart = (productId) => {
    const item = cart.find(item => item.id === productId)
    setCart(cart.filter(item => item.id !== productId))
    toast.success(`${item.name} removed from cart`)
  }

  const updateQuantity = (productId, delta) => {
    setCart(cart.map(item => {
      if (item.id === productId) {
        const newQuantity = item.quantity + delta
        if (newQuantity <= 0) {
          removeFromCart(productId)
          return item
        }
        return { ...item, quantity: newQuantity }
      }
      return item
    }).filter(item => item.quantity > 0))
  }

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0)
  }

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Your cart is empty!')
      return
    }

    setCheckingOut(true)
    const cartId = `cart-${Date.now()}`
    const total = calculateTotal()

    try {
      const response = await axios.post(`${API_BASE}/checkout`, {
        cartId,
        amount: total,
        currency: 'USD'
      }, {
        timeout: 10000
      })

      setOrderDetails({
        orderId: response.data.order?.orderId || 'N/A',
        authId: response.data.auth?.authId || 'N/A',
        amount: total,
        items: [...cart]
      })
      
      setOrderComplete(true)
      setCart([])
      setShowCart(false)
      toast.success('Order placed successfully!')
    } catch (error) {
      console.error('Checkout error:', error)
      
      if (error.response?.data?.error) {
        toast.error(`Checkout failed: ${error.response.data.message || error.response.data.error}`)
      } else {
        toast.error('Checkout failed. Please try again.')
      }
    } finally {
      setCheckingOut(false)
    }
  }

  const resetOrder = () => {
    setOrderComplete(false)
    setOrderDetails(null)
  }

  return (
    <>
      {/* Cart Button - Fixed Position */}
      <button 
        className="btn btn-primary"
        onClick={() => setShowCart(!showCart)}
        style={{
          position: 'fixed',
          bottom: '2rem',
          right: '2rem',
          zIndex: 50,
          boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)'
        }}
      >
        <ShoppingCart style={{ width: '1.25rem', height: '1.25rem' }} />
        <span>Cart</span>
        {cart.length > 0 && (
          <span className="badge badge-error" style={{
            position: 'absolute',
            top: '-0.5rem',
            right: '-0.5rem',
            minWidth: '1.5rem',
            height: '1.5rem',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            {cart.reduce((sum, item) => sum + item.quantity, 0)}
          </span>
        )}
      </button>

      {/* Order Success Modal */}
      <AnimatePresence>
        {orderComplete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 100,
              padding: '1rem'
            }}
            onClick={resetOrder}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="card"
              style={{ maxWidth: '32rem', width: '100%' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ textAlign: 'center' }}>
                <div className="icon-container" style={{
                  width: '4rem',
                  height: '4rem',
                  margin: '0 auto 1rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.2)'
                }}>
                  <CheckCircle style={{ width: '2rem', height: '2rem', color: 'var(--success-400)' }} />
                </div>
                
                <h2 className="text-2xl font-bold mb-2">Order Successful!</h2>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                  Your order has been placed successfully
                </p>

                <div className="card" style={{ backgroundColor: 'var(--bg-tertiary)', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div className="flex items-center justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>Order ID</span>
                      <span className="font-mono font-semibold">{orderDetails?.orderId}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>Auth ID</span>
                      <span className="font-mono font-semibold">{orderDetails?.authId}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>Total Amount</span>
                      <span className="font-bold text-lg">${orderDetails?.amount.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span style={{ color: 'var(--text-secondary)' }}>Items</span>
                      <span className="font-semibold">{orderDetails?.items.length} products</span>
                    </div>
                  </div>
                </div>

                <button className="btn btn-primary" style={{ width: '100%' }} onClick={resetOrder}>
                  Continue Shopping
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shopping Cart Sidebar */}
      <AnimatePresence>
        {showCart && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                zIndex: 90
              }}
              onClick={() => setShowCart(false)}
            />
            
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="glass"
              style={{
                position: 'fixed',
                top: 0,
                right: 0,
                bottom: 0,
                width: '100%',
                maxWidth: '28rem',
                zIndex: 100,
                display: 'flex',
                flexDirection: 'column',
                borderLeft: '1px solid var(--border-color)'
              }}
            >
              <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold">Shopping Cart</h2>
                  <button className="btn btn-secondary" onClick={() => setShowCart(false)}>
                    Close
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
                {cart.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
                    <ShoppingCart style={{ width: '4rem', height: '4rem', margin: '0 auto 1rem', color: 'var(--text-secondary)', opacity: 0.5 }} />
                    <p style={{ color: 'var(--text-secondary)' }}>Your cart is empty</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {cart.map((item) => (
                      <div key={item.id} className="card">
                        <div className="flex items-start justify-between gap-3">
                          <div style={{ flex: 1 }}>
                            <h3 className="font-semibold mb-1">{item.name}</h3>
                            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                              ${item.price.toFixed(2)} each
                            </p>
                          </div>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '0.5rem' }}
                            onClick={() => removeFromCart(item.id)}
                          >
                            <Trash2 style={{ width: '1rem', height: '1rem' }} />
                          </button>
                        </div>
                        
                        <div className="flex items-center justify-between mt-3">
                          <div className="flex items-center gap-2">
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.5rem', minWidth: '2rem' }}
                              onClick={() => updateQuantity(item.id, -1)}
                            >
                              <Minus style={{ width: '1rem', height: '1rem' }} />
                            </button>
                            <span className="font-semibold" style={{ minWidth: '2rem', textAlign: 'center' }}>
                              {item.quantity}
                            </span>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.5rem', minWidth: '2rem' }}
                              onClick={() => updateQuantity(item.id, 1)}
                            >
                              <Plus style={{ width: '1rem', height: '1rem' }} />
                            </button>
                          </div>
                          <span className="font-bold">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {cart.length > 0 && (
                <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-lg font-semibold">Total</span>
                    <span className="text-2xl font-bold">${calculateTotal().toFixed(2)}</span>
                  </div>
                  
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={handleCheckout}
                    disabled={checkingOut}
                  >
                    {checkingOut ? (
                      <>
                        <Loader style={{ width: '1.25rem', height: '1.25rem', animation: 'spin 1s linear infinite' }} />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard style={{ width: '1.25rem', height: '1.25rem' }} />
                        <span>Checkout</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Products Grid */}
      <section className="container py-8">
        <h2 className="text-2xl font-bold mb-6">Featured Products</h2>
        
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="card" style={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
                <div style={{ height: '12rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', marginBottom: '1rem' }} />
                <div style={{ height: '1.5rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', width: '75%', marginBottom: '0.5rem' }} />
                <div style={{ height: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', width: '50%' }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="card card-hover"
              >
                <div style={{
                  height: '12rem',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '1rem',
                  overflow: 'hidden',
                  position: 'relative',
                  backgroundColor: 'var(--bg-tertiary)'
                }}>
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover'
                      }}
                      onError={(e) => {
                        e.target.style.display = 'none'
                        e.target.nextSibling.style.display = 'flex'
                      }}
                    />
                  ) : null}
                  <div style={{
                    display: product.image ? 'none' : 'flex',
                    width: '100%',
                    height: '100%',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: `linear-gradient(135deg, ${['#3b82f6', '#10b981', '#a855f7', '#f97316', '#06b6d4', '#eab308'][index % 6]} 0%, ${['#06b6d4', '#34d399', '#ec4899', '#ef4444', '#3b82f6', '#f97316'][index % 6]} 100%)`
                  }}>
                    <Package style={{ width: '4rem', height: '4rem', color: 'white', opacity: 0.5 }} />
                  </div>
                </div>
                
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg font-semibold">{product.name}</h3>
                    <span className={`badge ${product.inventory > 50 ? 'badge-success' : product.inventory > 20 ? 'badge-warning' : 'badge-error'}`}>
                      {product.inventory} in stock
                    </span>
                  </div>
                  
                  <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
                    {product.category}
                  </p>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold">${product.price.toFixed(2)}</span>
                    <button
                      className="btn btn-primary"
                      onClick={() => addToCart(product)}
                      disabled={product.inventory === 0}
                    >
                      <ShoppingCart style={{ width: '1rem', height: '1rem' }} />
                      <span>{product.inventory === 0 ? 'Out of Stock' : 'Add to Cart'}</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

export default Shop

// Made with Bob
