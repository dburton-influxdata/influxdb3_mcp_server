/**
 * Log entry interface for MCP query and tool execution logging
 * 
 * This interface defines the structure of log entries created by the MCP server
 * for query execution, write operations, and database management operations.
 * 
 * @example Query operation log entry
 * ```typescript
 * {
 *   source: "mcp_query_log",
 *   query_id: "550e8400-e29b-41d4-a716-446655440000",
 *   timestamp_ms: 1738512000000,
 *   tool_name: "execute_query",
 *   database: "metrics",
 *   query: "SELECT * FROM cpu WHERE time > now() - INTERVAL '1h'",
 *   duration_ms: 42.5,
 *   success: true,
 *   result_count: 1234,
 *   http_status: 200,
 *   mcp_server_hostname: "mcp-server-1",
 *   cluster_uuid: "550e8400-1111-2222-3333-446655440000"
 * }
 * ```
 */
export interface LogEntry {
  // Core fields (always present)
  /** Source identifier for log categorization (e.g., "mcp_query_log", "mcp_write_log") */
  source: string;
  
  /** Unique query ID (UUID v4) for correlating MCP requests with InfluxDB execution logs */
  query_id: string;
  
  /** Timestamp in milliseconds since Unix epoch */
  timestamp_ms: number;
  
  /** MCP tool name (e.g., "execute_query", "write_line_protocol", "create_database") */
  tool_name: string;
  
  /** Operation duration in milliseconds */
  duration_ms: number;
  
  /** Whether the operation succeeded */
  success: boolean;
  
  // Query-specific fields (present for query operations)
  /** Database name for query operations */
  database?: string;
  
  /** SQL query text (original, without query_id comment) */
  query?: string;
  
  /** Number of rows returned by the query */
  result_count?: number;
  
  // Write-specific fields (present for write operations)
  /** Database name for write operations */
  write_database?: string;
  
  /** Size of line protocol data in bytes */
  line_protocol_bytes?: number;
  
  /** Number of points written */
  points_written?: number;
  
  // Database operation fields (present for DB management operations)
  /** Database operation type (e.g., "create", "update", "delete") */
  db_operation?: string;
  
  /** Parameters passed to database operation (serialized as JSON string) */
  db_operation_params?: string;
  
  // Error information (present when success=false)
  /** Error message when operation fails */
  error_message?: string;
  
  /** Error stack trace (optional, may be excluded for security/size) */
  error_stack?: string;
  
  /** HTTP status code from InfluxDB response */
  http_status?: number;
  
  // Context fields (optional but recommended)
  /** Hostname of the MCP server container (for multi-instance tracking) */
  mcp_server_hostname?: string;
  
  /** InfluxDB cluster UUID (for multi-cluster deployments) */
  cluster_uuid?: string;
  
  /** Session ID for grouping related operations (optional) */
  session_id?: string;
  
  /** User identifier if authentication is enabled (optional) */
  user_id?: string;
  
  /** Client IP address (optional) */
  client_ip?: string;
}

/**
 * Logging backend interface for pluggable log destinations
 * 
 * Implementations can target various logging systems:
 * - Loki (Grafana Loki push API)
 * - File (rotating JSON log files)
 * - Stdout (JSON to stdout for Docker log drivers)
 * - Null (no-op for disabling logging)
 * - Custom (user-provided implementations)
 * 
 * @example Implementing a custom backend
 * ```typescript
 * class CustomBackend implements LoggingBackend {
 *   async log(entry: LogEntry): Promise<void> {
 *     // Send to custom logging system
 *     await myLogger.send(entry);
 *   }
 *   
 *   async flush(): Promise<void> {
 *     // Optional: flush any buffered logs
 *     await myLogger.flush();
 *   }
 *   
 *   async close(): Promise<void> {
 *     // Optional: cleanup resources
 *     await myLogger.close();
 *   }
 * }
 * ```
 */
export interface LoggingBackend {
  /**
   * Log a single entry
   * 
   * This method MUST be non-blocking and should not throw errors that would
   * interrupt MCP operations. Implementations should handle errors gracefully
   * (e.g., log to stderr, retry with backoff, drop entries if necessary).
   * 
   * @param entry - The log entry to record
   * @returns Promise that resolves when the entry is queued/sent
   */
  log(entry: LogEntry): Promise<void>;
  
  /**
   * Flush any buffered log entries
   * 
   * Optional method for backends that batch log entries. Called during graceful
   * shutdown or when immediate delivery is required.
   * 
   * @returns Promise that resolves when all buffered entries are sent
   */
  flush?(): Promise<void>;
  
  /**
   * Close the logging backend and cleanup resources
   * 
   * Optional method called during server shutdown. Should flush any remaining
   * logs and release resources (file handles, network connections, etc.).
   * 
   * @returns Promise that resolves when cleanup is complete
   */
  close?(): Promise<void>;
}

/**
 * Configuration for query logging
 * 
 * These settings control the behavior of the query logging system.
 */
export interface QueryLoggingConfig {
  /** Enable or disable query logging (default: false) */
  enabled: boolean;
  
  /** Backend type(s) to use: "null", "stdout", "loki", "file" (comma-separated for multiple) */
  backend: string;
  
  /** Log query text (may contain sensitive data, default: true) */
  logQueryText: boolean;
  
  /** Maximum query text length before truncation (default: 10000) */
  queryTextMaxLength: number;
  
  /** Redact parameter values in queries (default: false) */
  redactQueryParams: boolean;
  
  /** Only log queries slower than this threshold in ms (0 = log all, default: 0) */
  minDurationMs: number;
  
  /** Sample rate 0.0-1.0 (1.0 = log everything, 0.1 = log 10%, default: 1.0) */
  sampleRate: number;
  
  /** Only log errors (default: false) */
  errorsOnly: boolean;
  
  /** Log query operations (execute_query, etc., default: true) */
  logQueryOperations: boolean;
  
  /** Log write operations (write_line_protocol, default: true) */
  logWriteOperations: boolean;
  
  /** Log database operations (create_database, etc., default: true) */
  logDbOperations: boolean;
  
  /** Log token operations (create_token, etc., default: false for security) */
  logTokenOperations: boolean;
  
  /** Log health check operations (default: false to reduce noise) */
  logHealthChecks: boolean;
  
  /** Inject query_id into SQL queries as comments (default: true) */
  injectQueryId: boolean;
  
  /** SQL comment prefix for query_id injection (default: "-- query_id:") */
  queryIdCommentPrefix: string;
}

/**
 * Backend-specific configuration options
 * 
 * These are optional configurations specific to each backend type.
 */
export interface BackendConfig {
  // Loki backend config
  loki?: {
    url: string;
    jobLabel: string;
    sourceLabel: string;
    batchSize: number;
    flushIntervalMs: number;
    timeoutMs: number;
  };
  
  // File backend config
  file?: {
    path: string;
    maxSizeMb: number;
    maxFiles: number;
    rotation: 'size' | 'daily' | 'weekly';
  };
  
  // Stdout backend config
  stdout?: {
    pretty: boolean; // Pretty-print JSON (dev only)
  };
}
