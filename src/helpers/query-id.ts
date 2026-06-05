import { randomUUID } from 'crypto';

/**
 * Generate a unique query ID
 * 
 * Uses Node.js crypto.randomUUID() to generate a RFC 4122 version 4 UUID.
 * These UUIDs are used to correlate MCP query requests with InfluxDB execution logs.
 * 
 * @returns A UUID v4 string (e.g., "550e8400-e29b-41d4-a716-446655440000")
 * 
 * @example
 * ```typescript
 * const queryId = generateQueryId();
 * console.log(queryId); // "550e8400-e29b-41d4-a716-446655440000"
 * ```
 */
export function generateQueryId(): string {
  return randomUUID();
}

/**
 * Inject a query ID into a SQL query as a leading comment
 * 
 * Prepends a SQL comment containing the query ID to the query text.
 * The comment format is: `-- query_id: <uuid>`
 * 
 * This enables correlation between MCP logs and InfluxDB execution logs,
 * as the query_id will appear in both:
 * - MCP log entry (query_id field)
 * - InfluxDB query log (extracted from SQL comment)
 * 
 * The query ID comment does not affect query execution or results.
 * 
 * @param query - The SQL query text
 * @param queryId - The query ID (UUID) to inject
 * @param commentPrefix - The comment prefix (default: "-- query_id:")
 * @returns The query with injected query ID comment
 * 
 * @example
 * ```typescript
 * const queryId = generateQueryId();
 * const query = "SELECT * FROM temperature";
 * const annotatedQuery = injectQueryId(query, queryId);
 * 
 * console.log(annotatedQuery);
 * // Output:
 * // -- query_id: 550e8400-e29b-41d4-a716-446655440000
 * // SELECT * FROM temperature
 * ```
 */
export function injectQueryId(
  query: string,
  queryId: string,
  commentPrefix: string = '-- query_id:'
): string {
  const comment = `${commentPrefix} ${queryId}`;
  const trimmedQuery = query.trim();
  
  // Add comment as first line, followed by the original query
  return `${comment}\n${trimmedQuery}`;
}

/**
 * Extract query ID from a SQL query comment
 * 
 * Searches for the query ID comment pattern in the query text and extracts
 * the UUID. This is useful for:
 * - Testing query ID injection
 * - Parsing InfluxDB logs to extract query IDs
 * - Validating query ID presence
 * 
 * @param query - The SQL query text (with or without query ID comment)
 * @param commentPrefix - The comment prefix to search for (default: "-- query_id:")
 * @returns The extracted query ID, or null if not found
 * 
 * @example
 * ```typescript
 * const query = `-- query_id: 550e8400-e29b-41d4-a716-446655440000
 * SELECT * FROM temperature`;
 * 
 * const queryId = extractQueryId(query);
 * console.log(queryId); // "550e8400-e29b-41d4-a716-446655440000"
 * ```
 */
export function extractQueryId(
  query: string,
  commentPrefix: string = '-- query_id:'
): string | null {
  // Build regex pattern: -- query_id: <uuid>
  // UUID pattern: 8-4-4-4-12 hexadecimal digits separated by hyphens
  const escapedPrefix = commentPrefix.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  const uuidPattern = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  const regex = new RegExp(`${escapedPrefix}\\s*(${uuidPattern})`, 'i');
  
  const match = query.match(regex);
  return match ? match[1] : null;
}

/**
 * Validate that a string is a valid UUID v4
 * 
 * Checks if the provided string matches the UUID v4 format:
 * - 8-4-4-4-12 hexadecimal digits
 * - Version nibble must be 4
 * - Variant nibble must be 8, 9, a, or b
 * 
 * @param uuid - The string to validate
 * @returns True if valid UUID v4, false otherwise
 * 
 * @example
 * ```typescript
 * isValidQueryId("550e8400-e29b-41d4-a716-446655440000"); // true
 * isValidQueryId("not-a-uuid"); // false
 * isValidQueryId("550e8400-e29b-31d4-a716-446655440000"); // false (version 3, not 4)
 * ```
 */
export function isValidQueryId(uuid: string): boolean {
  // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
  // where x is any hexadecimal digit and y is one of 8, 9, A, or B
  const uuidV4Regex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidV4Regex.test(uuid);
}
