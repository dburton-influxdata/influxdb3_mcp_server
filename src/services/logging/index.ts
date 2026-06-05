/**
 * Query Logging Module
 * 
 * Exports all query logging components for easy importing.
 */

// Core service
export { QueryLoggerService, OperationType } from '../query-logger.service.js';
export type { QueryOperation, WriteOperation, DbOperation } from '../query-logger.service.js';

// Interfaces and types
export type { 
  LogEntry, 
  LoggingBackend, 
  QueryLoggingConfig, 
  BackendConfig 
} from './backend.interface.js';

// Backends
export { NullBackend } from './null-backend.js';
export { StdoutBackend } from './stdout-backend.js';

// Factory
export { BackendFactory } from './backend-factory.js';

// Query ID utilities
export { 
  generateQueryId, 
  injectQueryId, 
  extractQueryId, 
  isValidQueryId 
} from '../../helpers/query-id.js';
