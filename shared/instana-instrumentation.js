/**
 * Instana Instrumentation Module
 * 
 * This module initializes Instana collector with proper configuration
 * and provides utilities for custom instrumentation.
 * 
 * IMPORTANT: This must be imported BEFORE any other modules in your service.
 * 
 * Usage:
 *   import './path/to/instana-instrumentation.js'
 *   // ... rest of your imports
 */

let instana = null;
let isEnabled = false;

// Check if Instana should be enabled
const INSTANA_ENABLED = process.env.INSTANA_ENABLED !== 'false';

if (INSTANA_ENABLED) {
  try {
    // Dynamic import for Instana collector
    const instanaModule = await import('@instana/collector');
    instana = instanaModule.default || instanaModule;
    
    // Initialize Instana with configuration
    instana({
      tracing: {
        enabled: true,
        automaticTracingEnabled: true,
        stackTraceLength: 10,
        disableAutomaticTracing: [],
      },
      metrics: {
        transmissionDelay: 1000, // Send metrics every second
      },
      serviceName: process.env.SERVICE_NAME || 'unknown-service',
      agentHost: process.env.INSTANA_AGENT_HOST || 'localhost',
      agentPort: process.env.INSTANA_AGENT_PORT || 42699,
    });
    
    isEnabled = true;
    console.log(`✓ Instana instrumentation enabled for ${process.env.SERVICE_NAME || 'service'}`);
  } catch (error) {
    console.warn('⚠ Instana collector not available - instrumentation disabled');
    console.warn('  Install with: npm install @instana/collector');
    isEnabled = false;
  }
}

/**
 * Get current span for custom instrumentation
 */
export function getCurrentSpan() {
  if (!isEnabled || !instana) return null;
  try {
    return instana.currentSpan();
  } catch (e) {
    return null;
  }
}

/**
 * Add custom annotation to current span
 */
export function annotate(key, value) {
  const span = getCurrentSpan();
  if (span) {
    try {
      span.annotate(key, value);
    } catch (e) {
      // Silently fail
    }
  }
}

/**
 * Mark current span as error
 */
export function setError(error) {
  const span = getCurrentSpan();
  if (span) {
    try {
      span.setError(error);
    } catch (e) {
      // Silently fail
    }
  }
}

/**
 * Track business metric
 */
export function trackBusinessMetric(name, value, tags = {}) {
  const span = getCurrentSpan();
  if (span) {
    try {
      span.annotate(`business.${name}`, value);
      Object.entries(tags).forEach(([key, val]) => {
        span.annotate(`business.${name}.${key}`, val);
      });
    } catch (e) {
      // Silently fail
    }
  }
}

/**
 * Track operation timing
 */
export function trackOperation(operation, metadata = {}) {
  const span = getCurrentSpan();
  const startTime = Date.now();
  
  if (span) {
    try {
      span.annotate('operation.name', operation);
      span.annotate('operation.start', startTime);
      Object.entries(metadata).forEach(([key, val]) => {
        span.annotate(`operation.${key}`, val);
      });
    } catch (e) {
      // Silently fail
    }
  }
  
  return {
    end: (success = true, result = {}) => {
      if (span) {
        try {
          span.annotate('operation.end', Date.now());
          span.annotate('operation.duration', Date.now() - startTime);
          span.annotate('operation.success', success);
          Object.entries(result).forEach(([key, val]) => {
            span.annotate(`operation.result.${key}`, val);
          });
        } catch (e) {
          // Silently fail
        }
      }
    }
  };
}

/**
 * Check if Instana is available and enabled
 */
export function isInstanaEnabled() {
  return isEnabled;
}

/**
 * Get Instana instance (for advanced usage)
 */
export function getInstana() {
  return instana;
}

export default {
  getCurrentSpan,
  annotate,
  setError,
  trackBusinessMetric,
  trackOperation,
  isInstanaEnabled,
  getInstana
};

// Made with Bob
