import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom'
import { Package, Activity } from 'lucide-react'
import { Toaster } from 'react-hot-toast'
import Shop from './components/Shop'
import Dashboard from './components/Dashboard'
import './App.css'

function Navigation() {
  const location = useLocation()
  
  return (
    <header className="glass border-b sticky top-0 z-50">
      <div className="container py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="icon-container bg-gradient-primary">
              {location.pathname === '/dashboard' ? (
                <Activity style={{ width: '1.5rem', height: '1.5rem', color: 'white' }} />
              ) : (
                <Package style={{ width: '1.5rem', height: '1.5rem', color: 'white' }} />
              )}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gradient">
                {location.pathname === '/dashboard' ? 'Service Dashboard' : 'Resilience Shop'}
              </h1>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {location.pathname === '/dashboard' 
                  ? 'Microservices Health Monitoring' 
                  : 'Microservices E-Commerce Demo'}
              </p>
            </div>
          </div>
          
          <nav className="flex items-center gap-2">
            <Link 
              to="/" 
              className={`btn ${location.pathname === '/' ? 'btn-primary' : 'btn-secondary'}`}
            >
              <Package style={{ width: '1.25rem', height: '1.25rem' }} />
              <span>Shop</span>
            </Link>
            <Link 
              to="/dashboard" 
              className={`btn ${location.pathname === '/dashboard' ? 'btn-primary' : 'btn-secondary'}`}
            >
              <Activity style={{ width: '1.25rem', height: '1.25rem' }} />
              <span>Dashboard</span>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  )
}

function App() {
  return (
    <Router>
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-primary)' }}>
        <Toaster position="top-right" />
        <Navigation />
        
        <Routes>
          <Route path="/" element={<Shop />} />
          <Route path="/dashboard" element={<Dashboard />} />
        </Routes>

        {/* Footer */}
        <footer className="container py-8 mt-12 border-t">
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            <p>Resilience Demo - Microservices Platform</p>
            <p className="mt-2">Demonstrating circuit breakers, retries, and fault tolerance with Instana + Turbonomic + Concert</p>
          </div>
        </footer>
      </div>
    </Router>
  )
}

export default App

// Made with Bob
