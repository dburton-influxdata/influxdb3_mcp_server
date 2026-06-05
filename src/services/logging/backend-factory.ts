import { LoggingBackend } from './backend.interface.js';
import { NullBackend } from './null-backend.js';
import { StdoutBackend } from './stdout-backend.js';

/**
 * Factory for creating logging backend instances from configuration
 * 
 * This factory reads environment variables and instantiates the appropriate
 * logging backend(s). Supports multiple backends simultaneously (e.g., loki,file).
 * 
 * Backend types:
 * - "null" - No-op backend (default when logging disabled)
 * - "stdout" - JSON to stdout (for Docker log drivers)
 * - "loki" - Grafana Loki HTTP push (Phase 3)
 * - "file" - Rotating log files (Phase 3)
 * 
 * @example Create from environment variables
 * ```typescript
 * // QUERY_LOG_BACKEND=stdout
 * const backend = BackendFactory.createFromEnv();
 * // Returns: StdoutBackend instance
 * ```
 * 
 * @example Multiple backends
 * ```typescript
 * // QUERY_LOG_BACKEND=loki,file
 * const backend = BackendFactory.createFromEnv();
 * // Returns: MultiBackend wrapping LokiBackend and FileBackend
 * ```
 */
export class BackendFactory {
  /**
   * Create a logging backend from environment variables
   * 
   * Reads QUERY_LOG_BACKEND and other configuration from process.env and
   * creates the appropriate backend instance(s).
   * 
   * @returns LoggingBackend instance (NullBackend if no valid backend configured)
   */
  static createFromEnv(): LoggingBackend {
    const backendType = process.env.QUERY_LOG_BACKEND?.toLowerCase().trim() || 'null';
    
    // Handle multiple backends (comma-separated)
    if (backendType.includes(',')) {
      const types = backendType.split(',').map(t => t.trim()).filter(t => t);
      const backends = types.map(type => this.createBackend(type)).filter(b => b);
      
      if (backends.length === 0) {
        console.warn('[BackendFactory] No valid backends configured, using NullBackend');
        return new NullBackend();
      }
      
      if (backends.length === 1) {
        return backends[0];
      }
      
      // Multiple backends - wrap in MultiBackend
      return new MultiBackend(backends);
    }
    
    // Single backend
    return this.createBackend(backendType);
  }
  
  /**
   * Create a specific backend by type
   * 
   * @param type - Backend type ("null", "stdout", "loki", "file")
   * @returns LoggingBackend instance
   * @private
   */
  private static createBackend(type: string): LoggingBackend {
    switch (type) {
      case 'null':
        return new NullBackend();
      
      case 'stdout':
        return this.createStdoutBackend();
      
      case 'loki':
        // TODO: Phase 3 - implement LokiBackend
        console.warn('[BackendFactory] Loki backend not yet implemented (Phase 3), using NullBackend');
        return new NullBackend();
      
      case 'file':
        // TODO: Phase 3 - implement FileBackend
        console.warn('[BackendFactory] File backend not yet implemented (Phase 3), using NullBackend');
        return new NullBackend();
      
      default:
        console.warn(`[BackendFactory] Unknown backend type "${type}", using NullBackend`);
        return new NullBackend();
    }
  }
  
  /**
   * Create StdoutBackend from environment variables
   * 
   * Configuration:
   * - LOG_STDOUT_PRETTY: Enable pretty-printing (default: false)
   * 
   * @returns StdoutBackend instance
   * @private
   */
  private static createStdoutBackend(): StdoutBackend {
    const pretty = process.env.LOG_STDOUT_PRETTY?.toLowerCase() === 'true';
    return new StdoutBackend({ pretty });
  }
}

/**
 * Multi-backend wrapper for logging to multiple destinations
 * 
 * This backend wraps multiple backends and logs to all of them simultaneously.
 * Useful for scenarios like:
 * - Loki for real-time monitoring + File for audit compliance
 * - Stdout for Docker logs + File for local debugging
 * 
 * Errors in individual backends do not affect other backends or query execution.
 * 
 * @example
 * ```typescript
 * const backend = new MultiBackend([
 *   new StdoutBackend(),
 *   new FileBackend({ path: '/var/log/mcp/queries.log' })
 * ]);
 * 
 * await backend.log(entry); // Logs to both stdout and file
 * ```
 */
class MultiBackend implements LoggingBackend {
  private backends: LoggingBackend[];
  
  /**
   * Create a multi-backend wrapper
   * 
   * @param backends - Array of backend instances to wrap
   */
  constructor(backends: LoggingBackend[]) {
    if (backends.length === 0) {
      throw new Error('MultiBackend requires at least one backend');
    }
    this.backends = backends;
  }
  
  /**
   * Log to all backends simultaneously
   * 
   * Errors in individual backends are caught and logged to stderr without
   * affecting other backends or interrupting query execution.
   * 
   * @param entry - The log entry to record
   * @returns Promise that resolves when all backends have processed the entry
   */
  async log(entry: LogEntry): Promise<void> {
    // Log to all backends in parallel
    const promises = this.backends.map(async (backend, index) => {
      try {
        await backend.log(entry);
      } catch (error) {
        console.error(`[MultiBackend] Backend ${index} failed to log:`, error);
      }
    });
    
    // Wait for all backends (errors are already caught)
    await Promise.all(promises);
  }
  
  /**
   * Flush all backends
   * 
   * @returns Promise that resolves when all backends are flushed
   */
  async flush(): Promise<void> {
    const promises = this.backends.map(async (backend, index) => {
      try {
        if (backend.flush) {
          await backend.flush();
        }
      } catch (error) {
        console.error(`[MultiBackend] Backend ${index} failed to flush:`, error);
      }
    });
    
    await Promise.all(promises);
  }
  
  /**
   * Close all backends
   * 
   * @returns Promise that resolves when all backends are closed
   */
  async close(): Promise<void> {
    const promises = this.backends.map(async (backend, index) => {
      try {
        if (backend.close) {
          await backend.close();
        }
      } catch (error) {
        console.error(`[MultiBackend] Backend ${index} failed to close:`, error);
      }
    });
    
    await Promise.all(promises);
  }
}

// Import LogEntry for MultiBackend type annotation
import { LogEntry } from './backend.interface.js';
