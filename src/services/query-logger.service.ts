import os from 'os';
import { LogEntry, LoggingBackend, QueryLoggingConfig } from './logging/backend.interface.js';
import { BackendFactory } from './logging/backend-factory.js';
import { generateQueryId, injectQueryId } from '../helpers/query-id.js';

/**
 * Operation types for logging
 */
export enum OperationType {
  Query = 'query',
  Write = 'write',
  Database = 'database',
  Token = 'token',
  Health = 'health',
  Other = 'other'
}

/**
 * Query operation metadata
 */
export interface QueryOperation {
  toolName: string;
  database: string;
  query: string;
  operationType?: OperationType;
}

/**
 * Write operation metadata
 */
export interface WriteOperation {
  toolName: string;
  database: string;
  lineProtocol: string;
  operationType?: OperationType;
}

/**
 * Database operation metadata
 */
export interface DbOperation {
  toolName: string;
  operation: 'create' | 'update' | 'delete' | 'list';
  database?: string;
  params?: Record<string, any>;
  operationType?: OperationType;
}

/**
 * Query Logger Service
 * 
 * Core service for logging MCP tool executions with query ID correlation.
 * 
 * Features:
 * - Generates unique query IDs for correlation
 * - Injects query IDs into SQL as comments
 * - Captures timing, results, and errors
 * - Routes logs to pluggable backends
 * - Non-blocking async logging
 * - Filtering (sampling, min duration, errors only)
 * - Privacy controls (redaction, query text exclusion)
 * 
 * @example Basic usage
 * ```typescript
 * const logger = new QueryLoggerService(config, backend);
 * 
 * // Log a query operation
 * const result = await logger.logQuery(
 *   { toolName: 'execute_query', database: 'metrics', query: 'SELECT * FROM cpu' },
 *   async (queryId) => {
 *     const annotated = injectQueryId(query, queryId);
 *     return await influxDbClient.query(database, annotated);
 *   }
 * );
 * ```
 */
export class QueryLoggerService {
  private config: QueryLoggingConfig;
  private backend: LoggingBackend;
  private hostname: string;
  
  /**
   * Create a new query logger service
   * 
   * @param config - Query logging configuration
   * @param backend - Logging backend (optional, will create from env if not provided)
   */
  constructor(config: QueryLoggingConfig, backend?: LoggingBackend) {
    this.config = config;
    this.backend = backend || BackendFactory.createFromEnv();
    this.hostname = os.hostname();
  }
  
  /**
   * Log a query operation
   * 
   * Wraps query execution with logging:
   * 1. Generates query ID
   * 2. Provides callback with query ID for injection
   * 3. Executes query
   * 4. Captures duration, result count, errors
   * 5. Logs to backend
   * 
   * @param operation - Query operation metadata
   * @param execute - Async callback that executes the query (receives queryId)
   * @returns Query result from execute callback
   * @throws Re-throws any error from execute callback after logging
   * 
   * @example
   * ```typescript
   * const result = await logger.logQuery(
   *   { toolName: 'execute_query', database: 'metrics', query: 'SELECT * FROM cpu' },
   *   async (queryId) => {
   *     const annotated = `-- query_id: ${queryId}\n${query}`;
   *     return await influxDbClient.query(database, annotated);
   *   }
   * );
   * ```
   */
  async logQuery<T>(
    operation: QueryOperation,
    execute: (queryId: string) => Promise<T>
  ): Promise<T> {
    // Check if logging is enabled and if this operation type should be logged
    if (!this.shouldLog(OperationType.Query)) {
      return await execute(generateQueryId()); // Still generate ID even if not logging
    }
    
    const queryId = generateQueryId();
    const startTime = Date.now();
    let result: T;
    let success = true;
    let errorMessage: string | undefined;
    let errorStack: string | undefined;
    let httpStatus = 200;
    let resultCount: number | undefined;
    
    try {
      result = await execute(queryId);
      
      // Try to extract result count if result is an array
      if (Array.isArray(result)) {
        resultCount = result.length;
      } else if (result && typeof result === 'object' && 'length' in result) {
        resultCount = (result as any).length;
      }
      
      return result;
    } catch (error: any) {
      success = false;
      errorMessage = error.message || String(error);
      errorStack = error.stack;
      httpStatus = error.status || error.statusCode || 500;
      throw error; // Re-throw after capturing error info
    } finally {
      const duration = Date.now() - startTime;
      
      // Create and log entry (async, don't wait)
      this.createAndLogEntry({
        source: 'mcp_query_log',
        query_id: queryId,
        timestamp_ms: startTime,
        tool_name: operation.toolName,
        database: operation.database,
        query: this.sanitizeQueryText(operation.query),
        duration_ms: duration,
        success,
        result_count: resultCount,
        error_message: errorMessage,
        error_stack: this.config.logQueryText ? errorStack : undefined, // Exclude stack if query text logging disabled
        http_status: httpStatus,
        mcp_server_hostname: this.hostname,
      }, duration, success).catch(err => {
        // Log backend errors to stderr without interrupting query execution
        console.error('[QueryLoggerService] Failed to log query:', err);
      });
    }
  }
  
  /**
   * Log a write operation
   * 
   * Similar to logQuery but for write operations (line protocol).
   * Note: Line protocol does not support SQL comments, so query ID is
   * logged but not injected.
   * 
   * @param operation - Write operation metadata
   * @param execute - Async callback that executes the write
   * @returns Write result from execute callback
   * @throws Re-throws any error from execute callback after logging
   */
  async logWrite<T>(
    operation: WriteOperation,
    execute: () => Promise<T>
  ): Promise<T> {
    if (!this.shouldLog(OperationType.Write)) {
      return await execute();
    }
    
    const queryId = generateQueryId();
    const startTime = Date.now();
    let result: T;
    let success = true;
    let errorMessage: string | undefined;
    let httpStatus = 204; // Writes typically return 204 No Content
    
    try {
      result = await execute();
      return result;
    } catch (error: any) {
      success = false;
      errorMessage = error.message || String(error);
      httpStatus = error.status || error.statusCode || 500;
      throw error;
    } finally {
      const duration = Date.now() - startTime;
      const lineProtocolBytes = Buffer.byteLength(operation.lineProtocol, 'utf8');
      
      // Estimate points written (count newlines as proxy)
      const pointsWritten = operation.lineProtocol.split('\n').filter(line => line.trim()).length;
      
      this.createAndLogEntry({
        source: 'mcp_write_log',
        query_id: queryId,
        timestamp_ms: startTime,
        tool_name: operation.toolName,
        write_database: operation.database,
        line_protocol_bytes: lineProtocolBytes,
        points_written: pointsWritten,
        duration_ms: duration,
        success,
        error_message: errorMessage,
        http_status: httpStatus,
        mcp_server_hostname: this.hostname,
      }, duration, success).catch(err => {
        console.error('[QueryLoggerService] Failed to log write:', err);
      });
    }
  }
  
  /**
   * Log a database operation
   * 
   * @param operation - Database operation metadata
   * @param execute - Async callback that executes the operation
   * @returns Operation result from execute callback
   * @throws Re-throws any error from execute callback after logging
   */
  async logDbOperation<T>(
    operation: DbOperation,
    execute: () => Promise<T>
  ): Promise<T> {
    if (!this.shouldLog(OperationType.Database)) {
      return await execute();
    }
    
    const queryId = generateQueryId();
    const startTime = Date.now();
    let result: T;
    let success = true;
    let errorMessage: string | undefined;
    let httpStatus = 200;
    
    try {
      result = await execute();
      return result;
    } catch (error: any) {
      success = false;
      errorMessage = error.message || String(error);
      httpStatus = error.status || error.statusCode || 500;
      throw error;
    } finally {
      const duration = Date.now() - startTime;
      
      this.createAndLogEntry({
        source: 'mcp_db_log',
        query_id: queryId,
        timestamp_ms: startTime,
        tool_name: operation.toolName,
        database: operation.database,
        db_operation: operation.operation,
        db_operation_params: operation.params ? JSON.stringify(operation.params) : undefined,
        duration_ms: duration,
        success,
        error_message: errorMessage,
        http_status: httpStatus,
        mcp_server_hostname: this.hostname,
      }, duration, success).catch(err => {
        console.error('[QueryLoggerService] Failed to log database operation:', err);
      });
    }
  }
  
  /**
   * Check if an operation type should be logged
   * 
   * @param type - Operation type
   * @returns True if should be logged
   * @private
   */
  private shouldLog(type: OperationType): boolean {
    // Check if logging is enabled
    if (!this.config.enabled) {
      return false;
    }
    
    // Check operation type flags
    switch (type) {
      case OperationType.Query:
        return this.config.logQueryOperations;
      case OperationType.Write:
        return this.config.logWriteOperations;
      case OperationType.Database:
        return this.config.logDbOperations;
      case OperationType.Token:
        return this.config.logTokenOperations;
      case OperationType.Health:
        return this.config.logHealthChecks;
      default:
        return true;
    }
  }
  
  /**
   * Create log entry and send to backend with filtering
   * 
   * @param entry - Partial log entry
   * @param duration - Operation duration in ms
   * @param success - Whether operation succeeded
   * @private
   */
  private async createAndLogEntry(
    entry: Partial<LogEntry>,
    duration: number,
    success: boolean
  ): Promise<void> {
    // Apply filters
    
    // Errors-only filter
    if (this.config.errorsOnly && success) {
      return; // Skip successful operations if errors-only mode
    }
    
    // Min duration filter
    if (duration < this.config.minDurationMs) {
      return; // Skip operations faster than threshold
    }
    
    // Sample rate filter
    if (this.config.sampleRate < 1.0 && Math.random() > this.config.sampleRate) {
      return; // Skip based on sample rate
    }
    
    // Log to backend (cast to LogEntry since we've populated required fields)
    await this.backend.log(entry as LogEntry);
  }
  
  /**
   * Sanitize query text based on configuration
   * 
   * @param query - Original query text
   * @returns Sanitized query text or undefined
   * @private
   */
  private sanitizeQueryText(query: string): string | undefined {
    if (!this.config.logQueryText) {
      return undefined; // Exclude query text entirely
    }
    
    let sanitized = query;
    
    // Truncate if too long
    if (sanitized.length > this.config.queryTextMaxLength) {
      sanitized = sanitized.substring(0, this.config.queryTextMaxLength) + '... [truncated]';
    }
    
    // Redact parameters (simple regex-based redaction)
    if (this.config.redactQueryParams) {
      // Redact common parameter patterns
      sanitized = sanitized
        .replace(/('[^']*')/g, "'[REDACTED]'")      // Single-quoted strings
        .replace(/("[^"]*")/g, '"[REDACTED]"')       // Double-quoted strings
        .replace(/=\s*(\d+)/g, '= [REDACTED]')       // Numeric literals
        .replace(/IN\s*\([^)]+\)/gi, 'IN ([REDACTED])'); // IN clauses
    }
    
    return sanitized;
  }
  
  /**
   * Flush any buffered logs
   * 
   * Call this during graceful shutdown to ensure all logs are sent.
   * 
   * @returns Promise that resolves when flush is complete
   */
  async flush(): Promise<void> {
    if (this.backend.flush) {
      await this.backend.flush();
    }
  }
  
  /**
   * Close the logger and cleanup resources
   * 
   * Call this during server shutdown.
   * 
   * @returns Promise that resolves when cleanup is complete
   */
  async close(): Promise<void> {
    await this.flush();
    if (this.backend.close) {
      await this.backend.close();
    }
  }
}
