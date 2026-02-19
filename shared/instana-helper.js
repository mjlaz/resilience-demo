/**
 * Instana Helper - Utility for custom instrumentation
 * 
 * Provides safe wrappers around Instana collector APIs
 * Falls back gracefully if Instana is not available
 */

let instana;

try {
  instana = require('@instana/collector');
} catch (e) {
  console.warn('Instana collector not available - instrumentation disabled');
  instana = null;
}

class InstanaHelper {
  /**
   * Add custom annotation to current span
   * @param {string} key - Annotation key
   * @param {any} value - Annotation value
   */
  static annotate(key, value) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.annotate(key, value);
      }
    } catch (e) {
      console.warn('Failed to annotate span:', e.message);
    }
  }

  /**
   * Mark current span as error
   * @param {Error} error - Error object
   */
  static setError(error) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.setError(error);
      }
    } catch (e) {
      console.warn('Failed to set error:', e.message);
    }
  }

  /**
   * Track business metric
   * @param {string} name - Metric name
   * @param {number} value - Metric value
   * @param {object} tags - Additional tags
   */
  static trackBusinessMetric(name, value, tags = {}) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.annotate(`business.${name}`, value);
        Object.entries(tags).forEach(([key, val]) => {
          span.annotate(`business.${name}.${key}`, val);
        });
      }
    } catch (e) {
      console.warn('Failed to track business metric:', e.message);
    }
  }

  /**
   * Track operation start
   * @param {string} operation - Operation name
   * @param {object} metadata - Operation metadata
   */
  static startOperation(operation, metadata = {}) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.annotate('operation.name', operation);
        span.annotate('operation.start', Date.now());
        Object.entries(metadata).forEach(([key, val]) => {
          span.annotate(`operation.${key}`, val);
        });
      }
    } catch (e) {
      console.warn('Failed to start operation:', e.message);
    }
  }

  /**
   * Track operation end
   * @param {string} operation - Operation name
   * @param {boolean} success - Operation success status
   * @param {object} result - Operation result
   */
  static endOperation(operation, success, result = {}) {
    if (!instana) return;
    
    try {
      const span = instana.currentSpan();
      if (span) {
        span.annotate('operation.end', Date.now());
        span.annotate('operation.success', success);
        Object.entries(result).forEach(([key, val]) => {
          span.annotate(`operation.result.${key}`, val);
        });
      }
    } catch (e) {
      console.warn('Failed to end operation:', e.message);
    }
  }

  /**
   * Check if Instana is available
   * @returns {boolean}
   */
  static isAvailable() {
    return instana !== null;
  }
}

module.exports = InstanaHelper;

// Made with Bob
