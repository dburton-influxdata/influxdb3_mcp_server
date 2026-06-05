import { LogEntry, LoggingBackend } from './backend.interface.js';

/**
 * Null logging backend - no-op implementation
 * 
 * This backend does nothing with log entries. It's used when:
 * 1. Query logging is disabled (ENABLE_QUERY_LOGGING=false)
 * 2. QUERY_LOG_BACKEND=null
 * 3. As a fallback when no valid backend is configured
 * 
 * The null backend has zero overhead and no I/O operations.
 * 
 * @example
 * ```typescript
 * const backend = new NullBackend();
 * await backend.log(entry); // Does nothing, returns immediately
 * ```
 */
export class NullBackend implements LoggingBackend {
  /**
   * No-op log method
   * 
   * @param _entry - The log entry (ignored)
   * @returns Promise that resolves immediately
   */
  async log(_entry: LogEntry): Promise<void> {
    // No-op: do nothing
    return Promise.resolve();
  }
  
  /**
   * No-op flush method
   * 
   * @returns Promise that resolves immediately
   */
  async flush(): Promise<void> {
    // No-op: nothing to flush
    return Promise.resolve();
  }
  
  /**
   * No-op close method
   * 
   * @returns Promise that resolves immediately
   */
  async close(): Promise<void> {
    // No-op: nothing to close
    return Promise.resolve();
  }
}
