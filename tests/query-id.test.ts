import { describe, it, expect } from "vitest";
import {
  generateQueryId,
  injectQueryId,
  extractQueryId,
  isValidQueryId,
} from "../src/helpers/query-id.js";

describe("generateQueryId", () => {
  it("generates a valid UUID v4", () => {
    const id = generateQueryId();
    expect(isValidQueryId(id)).toBe(true);
  });

  it("generates unique IDs", () => {
    const id1 = generateQueryId();
    const id2 = generateQueryId();
    expect(id1).not.toBe(id2);
  });

  it("generates IDs matching UUID v4 format", () => {
    const id = generateQueryId();
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(id).toMatch(uuidRegex);
  });
});

describe("isValidQueryId", () => {
  it("returns true for valid UUID v4", () => {
    expect(isValidQueryId("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
  });

  it("returns false for invalid UUID (wrong version)", () => {
    expect(isValidQueryId("550e8400-e29b-31d4-a716-446655440000")).toBe(false); // version 3
  });

  it("returns false for invalid UUID (wrong variant)", () => {
    expect(isValidQueryId("550e8400-e29b-41d4-1716-446655440000")).toBe(false); // variant 0
  });

  it("returns false for malformed UUID", () => {
    expect(isValidQueryId("not-a-uuid")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isValidQueryId("")).toBe(false);
  });

  it("returns false for UUID with wrong length", () => {
    expect(isValidQueryId("550e8400-e29b-41d4-a716-44665544000")).toBe(false);
  });
});

describe("injectQueryId", () => {
  it("injects query ID as SQL comment at start of query", () => {
    const query = "SELECT * FROM cpu";
    const queryId = "550e8400-e29b-41d4-a716-446655440000";
    const result = injectQueryId(query, queryId);
    expect(result).toBe(
      "-- query_id: 550e8400-e29b-41d4-a716-446655440000\nSELECT * FROM cpu",
    );
  });

  it("uses custom prefix when provided", () => {
    const query = "SELECT * FROM cpu";
    const queryId = "550e8400-e29b-41d4-a716-446655440000";
    const result = injectQueryId(query, queryId, "-- mcp_query:");
    expect(result).toBe(
      "-- mcp_query: 550e8400-e29b-41d4-a716-446655440000\nSELECT * FROM cpu",
    );
  });

  it("handles empty query", () => {
    const query = "";
    const queryId = "550e8400-e29b-41d4-a716-446655440000";
    const result = injectQueryId(query, queryId);
    expect(result).toBe(
      "-- query_id: 550e8400-e29b-41d4-a716-446655440000\n",
    );
  });

  it("preserves existing comments in query", () => {
    const query = "-- this is my query\nSELECT * FROM cpu";
    const queryId = "550e8400-e29b-41d4-a716-446655440000";
    const result = injectQueryId(query, queryId);
    expect(result).toBe(
      "-- query_id: 550e8400-e29b-41d4-a716-446655440000\n-- this is my query\nSELECT * FROM cpu",
    );
  });

  it("handles multi-line queries", () => {
    const query = "SELECT *\nFROM cpu\nWHERE time > now() - 1h";
    const queryId = "550e8400-e29b-41d4-a716-446655440000";
    const result = injectQueryId(query, queryId);
    expect(result).toContain("-- query_id:");
    expect(result).toContain("SELECT *");
    expect(result).toContain("FROM cpu");
  });
});

describe("extractQueryId", () => {
  it("extracts query ID from annotated query", () => {
    const query =
      "-- query_id: 550e8400-e29b-41d4-a716-446655440000\nSELECT * FROM cpu";
    const result = extractQueryId(query);
    expect(result).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("extracts query ID with custom prefix", () => {
    const query =
      "-- mcp_query: 550e8400-e29b-41d4-a716-446655440000\nSELECT * FROM cpu";
    const result = extractQueryId(query, "mcp_query:");
    expect(result).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("returns null when no query ID present", () => {
    const query = "SELECT * FROM cpu";
    const result = extractQueryId(query);
    expect(result).toBeNull();
  });

  it("returns null when query ID is invalid", () => {
    const query = "-- query_id: not-a-uuid\nSELECT * FROM cpu";
    const result = extractQueryId(query);
    expect(result).toBeNull();
  });

  it("extracts query ID from query with multiple comments", () => {
    const query =
      "-- query_id: 550e8400-e29b-41d4-a716-446655440000\n-- this is my query\nSELECT * FROM cpu";
    const result = extractQueryId(query);
    expect(result).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("handles whitespace variations", () => {
    const query =
      "-- query_id: 550e8400-e29b-41d4-a716-446655440000\nSELECT * FROM cpu";
    const result = extractQueryId(query);
    expect(result).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("returns null for empty string", () => {
    const result = extractQueryId("");
    expect(result).toBeNull();
  });
});

describe("round-trip injection and extraction", () => {
  it("round-trips correctly", () => {
    const originalQuery = "SELECT * FROM cpu WHERE time > now() - 1h";
    const queryId = generateQueryId();
    const annotated = injectQueryId(originalQuery, queryId);
    const extracted = extractQueryId(annotated);
    expect(extracted).toBe(queryId);
  });

  it("round-trips with custom prefix", () => {
    const originalQuery = "SELECT * FROM cpu";
    const queryId = generateQueryId();
    const prefix = "custom_id:";
    const annotated = injectQueryId(originalQuery, queryId, prefix);
    const extracted = extractQueryId(annotated, prefix);
    expect(extracted).toBe(queryId);
  });
});
