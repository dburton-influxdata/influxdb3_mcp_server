import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { BackendFactory } from "../src/services/logging/backend-factory.js";
import { NullBackend } from "../src/services/logging/null-backend.js";
import { StdoutBackend } from "../src/services/logging/stdout-backend.js";
import type { LogEntry } from "../src/services/logging/backend.interface.js";

describe("BackendFactory.createFromEnv", () => {
  let originalEnv: NodeJS.ProcessEnv;
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    originalEnv = { ...process.env };
    consoleLogSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    consoleLogSpy.mockRestore();
  });

  it("creates NullBackend when ENABLE_QUERY_LOGGING is false", () => {
    process.env.ENABLE_QUERY_LOGGING = "false";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(NullBackend);
  });

  it("creates NullBackend when QUERY_LOG_BACKEND is not set", () => {
    delete process.env.QUERY_LOG_BACKEND;
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(NullBackend);
  });

  it("creates NullBackend when QUERY_LOG_BACKEND is 'null'", () => {
    process.env.QUERY_LOG_BACKEND = "null";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(NullBackend);
  });

  it("creates StdoutBackend when QUERY_LOG_BACKEND is 'stdout'", () => {
    process.env.QUERY_LOG_BACKEND = "stdout";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(StdoutBackend);
  });

  it("is case-insensitive for backend names", () => {
    process.env.QUERY_LOG_BACKEND = "STDOUT";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(StdoutBackend);
  });

  it("respects LOG_STDOUT_PRETTY option", () => {
    process.env.QUERY_LOG_BACKEND = "stdout";
    process.env.LOG_STDOUT_PRETTY = "true";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(StdoutBackend);
    // Note: We can't directly test the pretty option without inspecting internals,
    // but we verify it doesn't throw
  });

  it("creates multi-backend when QUERY_LOG_BACKEND has multiple values", async () => {
    process.env.QUERY_LOG_BACKEND = "stdout,null";
    const backend = BackendFactory.createFromEnv();
    // Multi-backend wraps backends, so we can't use instanceof
    expect(backend).toBeDefined();

    // Test that it logs successfully
    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      duration_ms: 100,
      success: true,
    };
    await expect(backend.log(entry)).resolves.toBeUndefined();

    // Verify stdout backend was called
    expect(consoleLogSpy).toHaveBeenCalledOnce();
  });

  it("ignores unknown backend types and uses NullBackend", () => {
    process.env.QUERY_LOG_BACKEND = "unknown_backend";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(NullBackend);
  });

  it("handles mixed known and unknown backend types", async () => {
    process.env.QUERY_LOG_BACKEND = "stdout,unknown,null";
    const backend = BackendFactory.createFromEnv();
    // Should create multi-backend with stdout and null (unknown converted to null)
    expect(backend).toBeDefined();

    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      duration_ms: 100,
      success: true,
    };
    await backend.log(entry);

    // Verify stdout backend was called
    expect(consoleLogSpy).toHaveBeenCalled();
  });

  it("trims whitespace from backend names", () => {
    process.env.QUERY_LOG_BACKEND = " stdout ";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(StdoutBackend);
  });

  it("trims whitespace in comma-separated list", async () => {
    process.env.QUERY_LOG_BACKEND = " stdout , null ";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeDefined();

    const entry: LogEntry = {
      source: "mcp_query_log",
      query_id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp_ms: Date.now(),
      tool_name: "execute_query",
      database: "testdb",
      duration_ms: 100,
      success: true,
    };
    await backend.log(entry);

    // Verify stdout backend was called
    expect(consoleLogSpy).toHaveBeenCalled();
  });

  it("returns single backend when only one valid backend in list", () => {
    process.env.QUERY_LOG_BACKEND = "stdout,";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(StdoutBackend);
  });

  it("handles loki backend (not yet implemented, falls back to NullBackend)", () => {
    const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.QUERY_LOG_BACKEND = "loki";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(NullBackend);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining("Loki backend not yet implemented"),
    );
    consoleWarnSpy.mockRestore();
  });

  it("handles file backend (not yet implemented, falls back to NullBackend)", () => {
    const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.QUERY_LOG_BACKEND = "file";
    const backend = BackendFactory.createFromEnv();
    expect(backend).toBeInstanceOf(NullBackend);
    expect(consoleWarnSpy).toHaveBeenCalledWith(
      expect.stringContaining("File backend not yet implemented"),
    );
    consoleWarnSpy.mockRestore();
  });
});
