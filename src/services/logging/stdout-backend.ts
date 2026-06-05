import { LogEntry, LoggingBackend } from './backend.interface.js';

/**
 * Stdout logging backend - writes JSON to stdout
 * 
 * This backend writes log entries as JSON to stdout (one entry per line).
 * This is compatible with Docker logging drivers, Promtail, Fluentd, Logstash,
 * and other log collectors that read from container stdout.
 * 
 * Features:
 * - Newline-delimited JSON (NDJSON) format
 * - Optional pretty-printing for development
 * - Non-blocking writes
 * - Automatic error handling (logs to stderr on failure)
 * 
 * @example Basic usage
 * ```typescript
 * const backend = new StdoutBackend({ pretty: false });
 * await backend.log(entry); // Writes JSON to stdout
 * ```
 * 
 * @example Pretty-printing for development
 * ```typescript
 * const backend = new StdoutBackend({ pretty: true });
 * await backend.log(entry); // Writes formatted JSON to stdout
 * ```
 */
export class StdoutBackend implements LoggingBackend {
  private pretty: boolean;
  
  /**
   * Create a new stdout backend
   * 
   * @param options - Configuration options
   * @param options.pretty - Enable pretty-printing (default: false)
   */
  constructor(options: { pretty?: boolean } = {}) {
    this.pretty = options.pretty ?? false;
  }
  
  /**
   * Log an entry to stdout as JSON
   * 
   * Writes the log entry as a single line of JSON to stdout. If pretty-printing
   * is enabled, the JSON will be formatted with indentation.
   * 
   * Errors during JSON serialization or stdout writing are caught and logged
   * to stderr to avoid interrupting MCP operations.
   * 
   * @param entry - The log entry to write
   * @returns Promise that resolves when write is queued
   */
  async log(entry: LogEntry): Promise<void> {
    try {
      const json = this.pretty
        ? JSON.stringify(entry, null, 2) // Pretty-printed with 2-space indent
        : JSON.stringify(entry);          // Compact single-line
      
      // Write to stdout with newline
      // Using console.log ensures proper buffering and newline handling
      console.log(json);
      
      return Promise.resolve();
    } catch (error) {
      // Log serialization errors to stderr without interrupting operations
      console.error('[StdoutBackend] Failed to serialize log entry:', error);
      return Promise.resolve(); // Don't throw - logging failures should not crash the server
    }
  }
  
  /**
   * Flush stdout buffer
   * 
   * Node.js automatically flushes stdout, but this method ensures any buffered
   * data is written before the method returns.
   * 
   * @returns Promise that resolves when stdout is flushed
   */
  async flush(): Promise<void> {
    return new Promise((resolve) => {
      // process.stdout.write with callback ensures flush
      process.stdout.write('', (err) => {
        if (err) {
          console.error('[StdoutBackend] Failed to flush stdout:', err);
        }
        resolve();
      });
    });
  }
  
  /**
   * Close the backend
   * 
   * Flushes any remaining data and releases resources.
   * Note: This does NOT close process.stdout (that would terminate the process).
   * 
   * @returns Promise that resolves when cleanup is complete
   */
  async close(): Promise<void> {
    await this.flush();
    return Promise.resolve();
  }
}
