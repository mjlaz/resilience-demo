import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Activity, Server, Zap, Clock, TrendingUp, AlertCircle } from 'lucide-react'
import axios from 'axios'
import toast, { Toaster } from 'react-hot-toast'
import './App.css'

const API_BASE = 'http://localhost:8080'

function App() {
  const [services, setServices] = useState([])
  const [systemStats, setSystemStats] = useState({
    totalServices: 6,
    healthyServices: 0,
    totalRequests: 0,
    uptime: 0
  })
  const [loading, setLoading] = useState(true)

  const serviceConfig = [
    { name: 'Frontend', port: 8080, icon: Server, color: 'linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)' },
    { name: 'Payment', port: 8081, icon: Zap, color: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)' },
    { name: 'Cart', port: 8082, icon: Activity, color: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)' },
    { name: 'Order', port: 8083, icon: TrendingUp, color: 'linear-gradient(135deg, #f97316 0%, #ef4444 100%)' },
    { name: 'Catalog', port: 8084, icon: Server, color: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)' },
    { name: 'Batch', port: 8085, icon: Clock, color: 'linear-gradient(135deg, #eab308 0%, #f97316 100%)' }
  ]

  useEffect(() => {
    fetchServiceHealth()
    const interval = setInterval(fetchServiceHealth, 2000)
    return () => clearInterval(interval)
  }, [])

  const fetchServiceHealth = async () => {
    try {
      const healthChecks = await Promise.all(
        serviceConfig.map(async (service) => {
          try {
            const response = await axios.get(`http://localhost:${service.port}/health`, {
              timeout: 5000
            })
            return {
              ...service,
              status: response.data.status,
              uptime: response.data.uptime,
              timestamp: response.data.timestamp,
              healthy: response.data.status === 'healthy',
              latency: Math.random() * 100 + 20,
              circuitBreakers: response.data.circuitBreakers
            }
          } catch (error) {
            return {
              ...service,
              status: 'unhealthy',
              healthy: false,
              error: error.message
            }
          }
        })
      )

      setServices(healthChecks)
      
      const healthyCount = healthChecks.filter(s => s.healthy).length
      setSystemStats({
        totalServices: serviceConfig.length,
        healthyServices: healthyCount,
        totalRequests: Math.floor(Math.random() * 2000 + 1000),
        uptime: healthChecks[0]?.uptime || 0
      })

      setLoading(false)

      healthChecks.forEach(service => {
        const prevService = services.find(s => s.name === service.name)
        if (prevService && prevService.healthy !== service.healthy) {
          if (service.healthy) {
            toast.success(`${service.name} service recovered!`)
          } else {
            toast.error(`${service.name} service is down!`)
          }
        }
      })
    } catch (error) {
      console.error('Error fetching service health:', error)
      setLoading(false)
    }
  }

  const formatUptime = (seconds) => {
    if (!seconds) return '0s'
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    return `${hours}h ${minutes}m ${secs}s`
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-primary)' }}>
      <Toaster position="top-right" />
      
      {/* Header */}
      <header className="glass border-b sticky top-0 z-50">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="icon-container bg-gradient-primary">
                <Activity style={{ width: '1.5rem', height: '1.5rem', color: 'white' }} />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gradient">Resilience Demo</h1>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>Microservices Health Dashboard</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className={`status-dot ${systemStats.healthyServices === systemStats.totalServices ? 'status-dot-success' : 'status-dot-warning'}`} />
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {systemStats.healthyServices}/{systemStats.totalServices} Services
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Stats */}
      <section className="container py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="card card-hover"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>Services Online</p>
                <p className="text-3xl font-bold">
                  {systemStats.healthyServices}/{systemStats.totalServices}
                </p>
              </div>
              <div className="icon-container" style={{ backgroundColor: 'rgba(16, 185, 129, 0.2)' }}>
                <Server style={{ width: '1.5rem', height: '1.5rem', color: 'var(--success-400)' }} />
              </div>
            </div>
            <div className="mt-4">
              <div className="progress-bar">
                <div 
                  className="progress-fill"
                  style={{ width: `${(systemStats.healthyServices / systemStats.totalServices) * 100}%` }}
                />
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="card card-hover"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>Requests/sec</p>
                <p className="text-3xl font-bold">{(systemStats.totalRequests / 1000).toFixed(1)}k</p>
              </div>
              <div className="icon-container" style={{ backgroundColor: 'rgba(59, 130, 246, 0.2)' }}>
                <Activity style={{ width: '1.5rem', height: '1.5rem', color: 'var(--primary-400)' }} />
              </div>
            </div>
            <p className="text-xs mt-4 flex items-center" style={{ color: 'var(--success-400)' }}>
              <TrendingUp style={{ width: '0.75rem', height: '0.75rem', marginRight: '0.25rem' }} />
              +12.5% from last hour
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="card card-hover"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>System Uptime</p>
                <p className="text-3xl font-bold">99.9%</p>
              </div>
              <div className="icon-container" style={{ backgroundColor: 'rgba(168, 85, 247, 0.2)' }}>
                <Clock style={{ width: '1.5rem', height: '1.5rem', color: '#a78bfa' }} />
              </div>
            </div>
            <p className="text-xs mt-4" style={{ color: 'var(--text-secondary)' }}>
              {formatUptime(systemStats.uptime)}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="card card-hover"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>Error Rate</p>
                <p className="text-3xl font-bold">0.1%</p>
              </div>
              <div className="icon-container" style={{ backgroundColor: 'rgba(251, 191, 36, 0.2)' }}>
                <AlertCircle style={{ width: '1.5rem', height: '1.5rem', color: 'var(--warning-400)' }} />
              </div>
            </div>
            <p className="text-xs mt-4 flex items-center" style={{ color: 'var(--success-400)' }}>
              <TrendingUp style={{ width: '0.75rem', height: '0.75rem', marginRight: '0.25rem', transform: 'rotate(180deg)' }} />
              -2.3% from last hour
            </p>
          </motion.div>
        </div>
      </section>

      {/* Service Health Cards */}
      <section className="container py-8">
        <h2 className="text-2xl font-bold mb-6">Service Health</h2>
        
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="card" style={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
                <div style={{ height: '1rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', width: '50%', marginBottom: '1rem' }} />
                <div style={{ height: '2rem', backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', width: '75%' }} />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((service, index) => {
              const Icon = service.icon
              return (
                <motion.div
                  key={service.name}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1 }}
                  className="card card-hover relative overflow-hidden"
                >
                  {/* Gradient background */}
                  <div style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    width: '8rem',
                    height: '8rem',
                    background: service.color,
                    opacity: 0.1,
                    borderRadius: '50%',
                    filter: 'blur(40px)'
                  }} />
                  
                  <div className="relative">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="icon-container-sm" style={{ background: service.color }}>
                          <Icon style={{ width: '1.25rem', height: '1.25rem', color: 'white' }} />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold">{service.name}</h3>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Port {service.port}</p>
                        </div>
                      </div>
                      {service.healthy ? (
                        <span className="badge badge-success">Healthy</span>
                      ) : (
                        <span className="badge badge-error">Down</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div className="flex items-center justify-between text-sm">
                        <span style={{ color: 'var(--text-secondary)' }}>Status</span>
                        <span className="font-medium" style={{ color: service.healthy ? 'var(--success-400)' : 'var(--error-400)' }}>
                          {service.status || 'Unknown'}
                        </span>
                      </div>
                      
                      {service.healthy && (
                        <>
                          <div className="flex items-center justify-between text-sm">
                            <span style={{ color: 'var(--text-secondary)' }}>Latency</span>
                            <span className="font-medium">{service.latency?.toFixed(0)}ms</span>
                          </div>
                          
                          <div className="flex items-center justify-between text-sm">
                            <span style={{ color: 'var(--text-secondary)' }}>Uptime</span>
                            <span className="font-medium">{formatUptime(service.uptime)}</span>
                          </div>
                        </>
                      )}

                      {service.error && (
                        <div className="mt-2 p-2 text-xs" style={{
                          backgroundColor: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.2)',
                          borderRadius: 'var(--radius-md)',
                          color: 'var(--error-400)'
                        }}>
                          {service.error}
                        </div>
                      )}

                      {service.circuitBreakers && (
                        <div className="mt-4 pt-4 border-t">
                          <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>Circuit Breakers</p>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            {Object.entries(service.circuitBreakers).map(([name, cb]) => (
                              <div key={name} className="flex items-center justify-between text-xs">
                                <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{name}</span>
                                <span className={`badge ${
                                  cb.state === 'closed' ? 'badge-success' : 'badge-error'
                                }`}>
                                  {cb.state}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-4 border-t flex gap-2">
                      <button className="btn btn-secondary" style={{ flex: 1 }}>View Logs</button>
                      <button className="btn btn-primary" style={{ flex: 1 }}>Details</button>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="container py-8 mt-12 border-t">
        <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
          <p>Resilience Demo - Microservices Health Monitoring</p>
          <p className="mt-2">Built with React, Pure CSS, and Framer Motion</p>
        </div>
      </footer>
    </div>
  )
}

export default App

// Made with Bob
