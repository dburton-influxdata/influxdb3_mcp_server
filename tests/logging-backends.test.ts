import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NullBackend } from "../src/services/logging/null-backend.js";
import { StdoutBackend } from "../src/services/logging/stdout-backend.js";
import type { LogEntry } from "../src/services/logging/backend.interface.js";

describe("NullBackend", () => {
  it("creates instance without throwing", () => {
    expect(() => new NullBackend()).not.toThrow();
  });

  it("log() is a no-op and does not throw", async () => {
    const backend = new NullBackend();
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      query: "SELECT * FROM cpu",
      duration_ms: 123,
      success: true,
    };
    await expect(backend.log(entry)).resolves.toBeUndefined();
  });

  it("flush() is a no-op and does not throw", async () => {
    const backend = new NullBackend();
    await expect(backend.flush()).resolves.toBeUndefined();
  });

  it("close() is a no-op and does not throw", async () => {
    const backend = new NullBackend();
    await expect(backend.close()).resolves.toBeUndefined();
  });

  it("handles rapid log() calls without errors", async () => {
    const backend = new NullBackend();
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      duration_ms: 100,
      success: true,
    };

    const promises = Array.from({ length: 100 }, () => backend.log(entry));
    await expect(Promise.all(promises)).resolves.toBeDefined();
  });
});

describe("StdoutBackend", () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleLogSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
  });

  it("creates instance with default config (compact JSON)", () => {
    expect(() => new StdoutBackend()).not.toThrow();
  });

  it("creates instance with pretty-print enabled", () => {
    expect(() => new StdoutBackend({ pretty: true })).not.toThrow();
  });

  it("logs entry as compact JSON to stdout by default", async () => {
    const backend = new StdoutBackend();
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: 1609459200000,
      tool_name: "execute_query",
      database: "testdb",
      query: "SELECT * FROM cpu",
      duration_ms: 123,
      success: true,
      result_count: 42,
    };

    await backend.log(entry);

    expect(consoleLogSpy).toHaveBeenCalledOnce();
    const logged = consoleLogSpy.mock.calls[0][0];
    expect(logged).toContain('"source":"mcp_query_log"');
    expect(logged).toContain('"query_id":"550e8400-e29b-41d4-a716-446655440000"');
    expect(logged).toContain('"tool_name":"execute_query"');
    expect(logged).toContain('"database":"testdb"');
    expect(logged).toContain('"query":"SELECT * FROM cpu"');
    expect(logged).toContain('"duration_ms":123');
    expect(logged).toContain('"success":true');
    expect(logged).toContain('"result_count":42');
    expect(logged).not.toContain("\n"); // Compact format, no newlines
  });

  it("logs entry as pretty JSON when pretty option enabled", async () => {
    const backend = new StdoutBackend({ pretty: true });
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: 1609459200000,
      tool_name: "execute_query",
      database: "testdb",
      duration_ms: 123,
      success: true,
    };

    await backend.log(entry);

    expect(consoleLogSpy).toHaveBeenCalledOnce();
    const logged = consoleLogSpy.mock.calls[0][0];
    expect(logged).toContain("{\n"); // Pretty format has newlines
    expect(logged).toContain('  "source": "mcp_query_log"');
    expect(logged).toContain('  "query_id":');
  });

  it("handles error entry with error_message field", async () => {
    const backend = new StdoutBackend();
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      query: "INVALID SQL",
      duration_ms: 50,
      success: false,
      error_message: "Syntax error: unexpected token",
      http_status: 400,
    };

    await backend.log(entry);

    expect(consoleLogSpy).toHaveBeenCalledOnce();
    const logged = consoleLogSpy.mock.calls[0][0];
    expect(logged).toContain('"success":false');
    expect(logged).toContain('"error_message":"Syntax error: unexpected token"');
    expect(logged).toContain('"http_status":400');
  });

  it("handles write operation entry", async () => {
    const backend = new StdoutBackend();
    const entry: LogEntry = {
      source: "mcp_write_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "write_line_protocol",
      write_database: "metrics",
      line_protocol_bytes: 1024,
      points_written: 10,
      duration_ms: 75,
      success: true,
      http_status: 204,
    };

    await backend.log(entry);

    expect(consoleLogSpy).toHaveBeenCalledOnce();
    const logged = consoleLogSpy.mock.calls[0][0];
    expect(logged).toContain('"source":"mcp_write_log"');
    expect(logged).toContain('"write_database":"metrics"');
    expect(logged).toContain('"line_protocol_bytes":1024');
    expect(logged).toContain('"points_written":10');
  });

  it("handles database operation entry", async () => {
    const backend = new StdoutBackend();
    const entry: LogEntry = {
      source: "mcp_db_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "create_database",
      database: "newdb",
      db_operation: "create",
      db_operation_params: '{"retentionPeriod":7776000000000000}',
      duration_ms: 200,
      success: true,
      http_status: 201,
    };

    await backend.log(entry);

    expect(consoleLogSpy).toHaveBeenCalledOnce();
    const logged = consoleLogSpy.mock.calls[0][0];
    expect(logged).toContain('"source":"mcp_db_log"');
    expect(logged).toContain('"db_operation":"create"');
  });

  it("includes mcp_server_hostname when provided", async () => {
    const backend = new StdoutBackend();
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      duration_ms: 100,
      success: true,
      mcp_server_hostname: "mcp-prod-01",
    };

    await backend.log(entry);

    expect(consoleLogSpy).toHaveBeenCalledOnce();
    const logged = consoleLogSpy.mock.calls[0][0];
    expect(logged).toContain('"mcp_server_hostname":"mcp-prod-01"');
  });

  it("flush() does not throw", async () => {
    const backend = new StdoutBackend();
    await expect(backend.flush()).resolves.toBeUndefined();
  });

  it("close() does not throw", async () => {
    const backend = new StdoutBackend();
    await expect(backend.close()).resolves.toBeUndefined();
  });

  it("handles multiple log() calls in sequence", async () => {
    const backend = new StdoutBackend();
    const entry1: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "db1",
      duration_ms: 50,
      success: true,
    };
    const entry2: LogEntry = {
      source: "mcp_query_log",
      query_id: "660e8400-e29b-41d4-a716-446655440001",
      timestamp_ms: Date.now(),
      tool_name: "list_databases",
      duration_ms: 25,
      success: true,
    };

    await backend.log(entry1);
    await backend.log(entry2);

    expect(consoleLogSpy).toHaveBeenCalledTimes(2);
  });
});
