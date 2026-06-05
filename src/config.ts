/**
 * MCP Server Configuration
 *
 * Handles environment variables and configuration for the standalone MCP server
 */

import dotenv from "dotenv";
import { InfluxProductType } from "./helpers/enums/influx-product-types.enum.js";

dotenv.config();

export interface InfluxConfig {
  url?: string;
  token?: string;
  management_token?: string;
  type: string;
  account_id?: string;
  cluster_id?: string;
}

export interface QueryLoggingConfig {
  enabled: boolean;
  backend: string;
  logQueryText: boolean;
  queryTextMaxLength: number;
  redactQueryParams: boolean;
  minDurationMs: number;
  sampleRate: number;
  errorsOnly: boolean;
  logQueryOperations: boolean;
  logWriteOperations: boolean;
  logDbOperations: boolean;
  logTokenOperations: boolean;
  logHealthChecks: boolean;
  injectQueryId: boolean;
  queryIdCommentPrefix: string;
}

export interface McpServerConfig {
  influx: InfluxConfig;
  server: {
    name: string;
    version: string;
  };
  queryLogging: QueryLoggingConfig;
}

/**
 * Load configuration from environment variables
 */
export function loadConfig(): McpServerConfig {
  return {
    influx: {
      url: process.env.INFLUX_DB_INSTANCE_URL,
      token:
        process.env.INFLUX_DB_TOKEN ||
        process.env.INFLUX_DB_DATABASE_TOKEN ||
        undefined,
      management_token: process.env.INFLUX_DB_MANAGEMENT_TOKEN || undefined,
      type:
        (process.env.INFLUX_DB_PRODUCT_TYPE as InfluxProductType) || "unknown",
      account_id: process.env.INFLUX_DB_ACCOUNT_ID,
      cluster_id: process.env.INFLUX_DB_CLUSTER_ID,
    },
    server: {
      name: "influxdb-mcp-server",
      version: "1.3.0",
    },
    queryLogging: loadQueryLoggingConfig(),
  };
}

/**
 * Load query logging configuration from environment variables
 */
export function loadQueryLoggingConfig(): QueryLoggingConfig {
  // Check if query logging is enabled
  const enabled = process.env.ENABLE_QUERY_LOGGING?.toLowerCase() === 'true';
  
  // Shorthand: LOG_TO_STDOUT=true is equivalent to ENABLE_QUERY_LOGGING=true + QUERY_LOG_BACKEND=stdout
  const logToStdout = process.env.LOG_TO_STDOUT?.toLowerCase() === 'true';
  
  const backend = process.env.QUERY_LOG_BACKEND || (logToStdout ? 'stdout' : 'null');
  
  return {
    enabled: enabled || logToStdout,
    backend,
    logQueryText: process.env.LOG_QUERY_TEXT?.toLowerCase() !== 'false', // Default: true
    queryTextMaxLength: parseInt(process.env.LOG_QUERY_TEXT_MAX_LENGTH || '10000', 10),
    redactQueryParams: process.env.REDACT_QUERY_PARAMS?.toLowerCase() === 'true', // Default: false
    minDurationMs: parseInt(process.env.LOG_MIN_DURATION_MS || '0', 10), // Default: 0 (log all)
    sampleRate: parseFloat(process.env.LOG_SAMPLE_RATE || '1.0'), // Default: 1.0 (100%)
    errorsOnly: process.env.LOG_ERRORS_ONLY?.toLowerCase() === 'true', // Default: false
    logQueryOperations: process.env.LOG_QUERY_OPERATIONS?.toLowerCase() !== 'false', // Default: true
    logWriteOperations: process.env.LOG_WRITE_OPERATIONS?.toLowerCase() !== 'false', // Default: true
    logDbOperations: process.env.LOG_DB_OPERATIONS?.toLowerCase() !== 'false', // Default: true
    logTokenOperations: process.env.LOG_TOKEN_OPERATIONS?.toLowerCase() === 'true', // Default: false (security)
    logHealthChecks: process.env.LOG_HEALTH_CHECKS?.toLowerCase() === 'true', // Default: false (noisy)
    injectQueryId: process.env.INJECT_QUERY_ID?.toLowerCase() !== 'false', // Default: true when logging enabled
    queryIdCommentPrefix: process.env.QUERY_ID_COMMENT_PREFIX || '-- query_id:',
  };
}

/**
 * Validate that required configuration is present
 */
export function validateConfig(config: McpServerConfig): void {
  const errors: string[] = [];

  if (
    !config.influx.type ||
    ![
      InfluxProductType.Enterprise,
      InfluxProductType.Core,
      InfluxProductType.CloudDedicated,
      InfluxProductType.CloudServerless,
      InfluxProductType.Clustered,
    ].includes(config.influx.type as InfluxProductType)
  ) {
    errors.push(
      `INFLUX_DB_PRODUCT_TYPE is required and must be one of: ${InfluxProductType.Enterprise}, ${InfluxProductType.Core}, ${InfluxProductType.CloudDedicated}, ${InfluxProductType.CloudServerless}, ${InfluxProductType.Clustered}`,
    );
  }

  if (config.influx.type === InfluxProductType.CloudDedicated) {
    if (!config.influx.cluster_id) {
      errors.push("INFLUX_DB_CLUSTER_ID is required for cloud-dedicated");
    }
    const hasQueryWrite = config.influx.cluster_id && config.influx.token;
    const hasManagement =
      config.influx.cluster_id &&
      config.influx.account_id &&
      config.influx.management_token;
    if (!hasQueryWrite && !hasManagement) {
      errors.push(
        "For cloud-dedicated, provide at least either: (CLUSTER_ID + DB TOKEN) for query/write, or (CLUSTER_ID + ACCOUNT_ID + MANAGEMENT TOKEN) for management API.",
      );
    }
  } else if (config.influx.type === InfluxProductType.Clustered) {
    const hasQueryWrite = config.influx.token;
    const hasManagement = config.influx.management_token;
    config.influx.account_id = "11111111-1111-1111-1111-111111111111"; // Dummy account ID for clustered for compatibility with cloud-dedicated handlers
    config.influx.cluster_id = "11111111-1111-1111-1111-111111111111"; // Dummy cluster ID for clustered for compatibility with cloud-dedicated handlers
    if (!hasQueryWrite && !hasManagement) {
      errors.push(
        "For clustered, provide at least either: DB TOKEN for query/write, or MANAGEMENT TOKEN for management API.",
      );
    }
  } else if (config.influx.type === InfluxProductType.CloudServerless) {
    if (!config.influx.url) {
      errors.push("INFLUX_DB_INSTANCE_URL is required for cloud-serverless");
    }
    if (!config.influx.token) {
      errors.push("INFLUX_DB_TOKEN is required for cloud-serverless");
    }
  } else if (
    [InfluxProductType.Enterprise, InfluxProductType.Core].includes(
      config.influx.type as InfluxProductType,
    )
  ) {
    if (!config.influx.url) {
      errors.push("INFLUX_DB_INSTANCE_URL is required for core/enterprise");
    }
    if (!config.influx.token) {
      errors.push("INFLUX_DB_TOKEN is required for core/enterprise");
    }
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join("\n")}`);
  }
}
