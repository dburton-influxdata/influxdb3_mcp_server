# InfluxDB MCP Server

[![CI](https://github.com/influxdata/influxdb3_mcp_server/actions/workflows/ci.yml/badge.svg)](https://github.com/influxdata/influxdb3_mcp_server/actions/workflows/ci.yml)
<!-- [![Unit Tests](https://github.com/influxdata/influxdb3_mcp_server/actions/workflows/unit.yml/badge.svg)](https://github.com/influxdata/influxdb3_mcp_server/actions/workflows/unit.yml) -->
<!-- [![Lint](https://github.com/influxdata/influxdb3_mcp_server/actions/workflows/lint.yml/badge.svg)](https://github.com/influxdata/influxdb3_mcp_server/actions/workflows/lint.yml) -->
[![Trust Score](https://archestra.ai/mcp-catalog/api/badge/quality/influxdata/influxdb3_mcp_server)](https://archestra.ai/mcp-catalog/influxdata__influxdb3_mcp_server)

Model Context Protocol (MCP) server for InfluxDB 3 integration. Provides tools, resources, and prompts for interacting with InfluxDB v3 (Core/Enterprise/Cloud Dedicated/Clustered/Cloud Serverless) via MCP clients.

---

## Prerequisites

- **InfluxDB 3 Instance**: URL and token (Core/Enterprise/Cloud Serverless) or Cluster ID and tokens (Cloud Dedicated/Clustered)
- **Node.js**: v20.11 or newer (for npm/npx usage)
- **npm**: v9 or newer (for npm/npx usage)
- **Docker**: (for Docker-based setup)

---

## Available Tools

| Tool Name                     | Description                                                       | Availability                         |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------------ |
| `load_database_context`       | Load optional custom database context and documentation           | All versions                         |
| `get_help`                    | Get help and troubleshooting guidance for InfluxDB operations     | All versions                         |
| `write_line_protocol`         | Write data using InfluxDB line protocol                           | All versions                         |
| `create_database`             | Create a new database (with cloud-specific config options)        | All versions                         |
| `update_database`             | Update database configuration (retention, etc.)                   | Cloud Dedicated/Clustered/Serverless |
| `delete_database`             | Delete a database by name (irreversible)                          | All versions                         |
| `execute_query`               | Run a SQL query against a database (supports multiple formats)    | All versions                         |
| `get_measurements`            | List all measurements (tables) in a database                      | All versions                         |
| `get_measurement_schema`      | Get schema (columns/types) for a measurement/table                | All versions                         |
| `create_admin_token`          | Create a new admin token (full permissions)                       | Core/Enterprise only                 |
| `list_admin_tokens`           | List all admin tokens (with optional filtering)                   | Core/Enterprise only                 |
| `create_resource_token`       | Create a resource token for specific DBs and permissions          | Core/Enterprise only                 |
| `list_resource_tokens`        | List all resource tokens (with filtering and ordering)            | Core/Enterprise only                 |
| `delete_token`                | Delete a token by name                                            | Core/Enterprise only                 |
| `regenerate_operator_token`   | Regenerate the operator token (dangerous/irreversible)            | Core/Enterprise only                 |
| `cloud_list_database_tokens`  | List all database tokens for Cloud-Dedicated/Clustered cluster    | Cloud Dedicated/Clustered            |
| `cloud_get_database_token`    | Get details of a specific database token by ID                    | Cloud Dedicated/Clustered            |
| `cloud_create_database_token` | Create a new database token for Cloud-Dedicated/Clustered cluster | Cloud Dedicated/Clustered            |
| `cloud_update_database_token` | Update an existing database token                                 | Cloud Dedicated/Clustered            |
| `cloud_delete_database_token` | Delete a database token from Cloud-Dedicated/Clustered cluster    | Cloud Dedicated/Clustered            |
| `list_databases`              | List all available databases in the instance                      | All versions                         |
| `health_check`                | Check InfluxDB connection and health status                       | All versions                         |

---

## Available Resources

| Resource Name      | Description                                             |
| ------------------ | ------------------------------------------------------- |
| `influx-config`    | Read-only access to InfluxDB configuration              |
| `influx-status`    | Real-time connection and health status                  |
| `influx-databases` | List of all databases in the instance                   |
| `context-file`     | Custom user-provided database context and documentation |

---

## Available Prompts

| Prompt Name      | Description                                       |
| ---------------- | ------------------------------------------------- |
| `list-databases` | Generate a prompt to list all available databases |
| `check-health`   | Generate a prompt to check InfluxDB health status |
| `load-context`   | Load custom database context and documentation    |

---

## Query Logging (Optional)

The MCP server supports pluggable query logging for audit trails, performance monitoring, and MCP↔InfluxDB correlation. Query logging is **opt-in** and **disabled by default**, with zero performance impact when turned off.

### Features

- **Pluggable Backends**: Log to stdout (Docker logs), Loki (Phase 3), or files (Phase 3)
- **Query ID Correlation**: Unique UUIDs injected as SQL comments for MCP↔InfluxDB log correlation
- **Performance Tracking**: Captures duration, result counts, errors, HTTP status codes
- **Privacy Controls**: Optional query text exclusion, parameter redaction, truncation
- **Filtering**: Sample rate, minimum duration, errors-only mode
- **Multi-Backend**: Log to multiple destinations simultaneously (e.g., Loki + File)
- **Non-Blocking**: Async logging with zero impact on query execution

### Quick Start

**Enable stdout logging** (JSON to console, captured by Docker log drivers):

```bash
# In your .env file or MCP client config
ENABLE_QUERY_LOGGING=true
QUERY_LOG_BACKEND=stdout
```

**Example logged query** (compact JSON, one line):
```json
{"source":"mcp_query_log","query_id":"550e8400-e29b-41d4-a716-446655440000","timestamp_ms":1704067200000,"tool_name":"execute_query","database":"metrics","query":"-- query_id: 550e8400-e29b-41d4-a716-446655440000\nSELECT * FROM cpu WHERE time > now() - 1h","duration_ms":123,"success":true,"result_count":42,"http_status":200,"mcp_server_hostname":"mcp-prod-01"}
```

### Configuration

All configuration is via environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `ENABLE_QUERY_LOGGING` | `false` | Master switch for query logging |
| `QUERY_LOG_BACKEND` | `null` | Backend type(s): `null`, `stdout`, `loki`, `file` (comma-separated for multiple) |
| `LOG_TO_STDOUT` | `false` | Shorthand for `QUERY_LOG_BACKEND=stdout` |
| `LOG_STDOUT_PRETTY` | `false` | Pretty-print JSON (human-readable, not for prod) |
| `LOG_QUERY_TEXT` | `true` | Include full query text in logs |
| `LOG_QUERY_TEXT_MAX_LENGTH` | `10000` | Truncate queries longer than this |
| `LOG_MIN_DURATION_MS` | `0` | Only log queries slower than this (ms) |
| `LOG_SAMPLE_RATE` | `1.0` | Sample rate 0.0-1.0 (1.0 = log everything) |
| `LOG_ERRORS_ONLY` | `false` | Only log failed operations |
| `LOG_QUERY_OPERATIONS` | `true` | Log `execute_query` tool calls |
| `LOG_WRITE_OPERATIONS` | `true` | Log `write_line_protocol` tool calls |
| `LOG_DB_OPERATIONS` | `true` | Log database create/update/delete |
| `LOG_TOKEN_OPERATIONS` | `false` | Log token operations (security-sensitive) |
| `LOG_HEALTH_CHECKS` | `false` | Log health checks (noisy) |
| `INJECT_QUERY_ID` | `true` | Inject query IDs as SQL comments |
| `QUERY_ID_COMMENT_PREFIX` | `-- query_id:` | SQL comment prefix for query IDs |

### Common Scenarios

**Development: Pretty-print to console**
```bash
ENABLE_QUERY_LOGGING=true
QUERY_LOG_BACKEND=stdout
LOG_STDOUT_PRETTY=true
```

**Production: High-volume filtering**
```bash
ENABLE_QUERY_LOGGING=true
QUERY_LOG_BACKEND=stdout
LOG_MIN_DURATION_MS=100        # Only slow queries
LOG_SAMPLE_RATE=0.1            # Sample 10% of queries
LOG_ERRORS_ONLY=false
```

**Compliance: Full audit trail without query text**
```bash
ENABLE_QUERY_LOGGING=true
QUERY_LOG_BACKEND=file
LOG_QUERY_TEXT=false           # Exclude sensitive query content
LOG_QUERY_OPERATIONS=true
LOG_WRITE_OPERATIONS=true
LOG_DB_OPERATIONS=true
LOG_TOKEN_OPERATIONS=true
```

**Debugging: Errors only**
```bash
ENABLE_QUERY_LOGGING=true
QUERY_LOG_BACKEND=stdout
LOG_ERRORS_ONLY=true
```

**Multi-backend: Loki + File** (Phase 3)
```bash
ENABLE_QUERY_LOGGING=true
QUERY_LOG_BACKEND=loki,file
```

### Log Schema

**Query operations** (`execute_query`):
```typescript
{
  source: "mcp_query_log",
  query_id: string,              // UUID for correlation
  timestamp_ms: number,
  tool_name: "execute_query",
  database: string,
  query?: string,                // Optional (controlled by LOG_QUERY_TEXT)
  duration_ms: number,
  success: boolean,
  result_count?: number,
  error_message?: string,
  error_stack?: string,
  http_status: number,
  mcp_server_hostname?: string
}
```

**Write operations** (`write_line_protocol`):
```typescript
{
  source: "mcp_write_log",
  query_id: string,
  timestamp_ms: number,
  tool_name: "write_line_protocol",
  write_database: string,
  line_protocol_bytes: number,
  points_written: number,
  duration_ms: number,
  success: boolean,
  error_message?: string,
  http_status: number,
  mcp_server_hostname?: string
}
```

### Query ID Correlation

Query IDs are automatically injected as SQL comments:

```sql
-- query_id: 550e8400-e29b-41d4-a716-446655440000
SELECT * FROM cpu WHERE time > now() - 1h
```

This enables **1:1 correlation** between:
- MCP server query logs (tool invocation, parameters, results)
- InfluxDB server logs (query planning, execution, errors)

**Example InfluxDB log entry** (with matching query_id):
```
2025-01-01T12:00:00Z [INFO] Query executed: query_id=550e8400-e29b-41d4-a716-446655440000, duration=123ms, rows=42
```

### Grafana Dashboard Integration (Phase 3)

When logging to Loki, use the included Grafana dashboard (UID: `a958edd6-3725-414a-a66b-d5ae99afb250`) for:
- MCP tool usage analytics (queries/sec, errors, latency p50/p95/p99)
- InfluxDB performance monitoring (slow queries, error patterns)
- **Correlated analysis**: Join MCP logs + InfluxDB logs by query_id
- Real-time alerting on error rates, latency spikes

Dashboard labels: `{job="influxdb-mcp-server", source="mcp_query_log"}`

### Architecture

Query logging uses a **pluggable backend architecture**:
- `NullBackend`: No-op (default when disabled)
- `StdoutBackend`: JSON to stdout (Docker log drivers, CloudWatch, etc.)
- `LokiBackend`: Grafana Loki HTTP push (Phase 3)
- `FileBackend`: Rotating log files (Phase 3)
- `MultiBackend`: Log to multiple destinations simultaneously

All backends are non-blocking and use async I/O. Logging errors are caught and logged to stderr without interrupting query execution.

---

## Setup & Integration Guide

### 1. Environment Variables

#### For Core/Enterprise InfluxDB:

You must provide:

- `INFLUX_DB_INSTANCE_URL` (e.g. `http://localhost:8181/`)
- `INFLUX_DB_TOKEN`
- `INFLUX_DB_PRODUCT_TYPE` (`core` or `enterprise`)

Example `.env`:

```env
INFLUX_DB_INSTANCE_URL=http://localhost:8181/
INFLUX_DB_TOKEN=your_influxdb_token_here
INFLUX_DB_PRODUCT_TYPE=core
```

#### For Cloud Serverless InfluxDB:

You must provide:

- `INFLUX_DB_INSTANCE_URL` (e.g. `https://us-east-1-1.aws.cloud2.influxdata.com`)
- `INFLUX_DB_TOKEN`
- `INFLUX_DB_PRODUCT_TYPE` (`cloud-serverless`)

Example `.env`:

```env
INFLUX_DB_INSTANCE_URL=https://us-east-1-1.aws.cloud2.influxdata.com
INFLUX_DB_TOKEN=your_influxdb_token_here
INFLUX_DB_PRODUCT_TYPE=cloud-serverless
```

#### For Cloud Dedicated InfluxDB:

You must provide `INFLUX_DB_PRODUCT_TYPE=cloud-dedicated` and `INFLUX_DB_CLUSTER_ID`, plus one of these token combinations:

**Option 1: Database Token Only** (Query/Write operations only):

```env
INFLUX_DB_PRODUCT_TYPE=cloud-dedicated
INFLUX_DB_CLUSTER_ID=your_cluster_id_here
INFLUX_DB_TOKEN=your_database_token_here
```

**Option 2: Management Token Only** (Database management only):

```env
INFLUX_DB_PRODUCT_TYPE=cloud-dedicated
INFLUX_DB_CLUSTER_ID=your_cluster_id_here
INFLUX_DB_ACCOUNT_ID=your_account_id_here
INFLUX_DB_MANAGEMENT_TOKEN=your_management_token_here
```

**Option 3: Both Tokens** (Full functionality):

```env
INFLUX_DB_PRODUCT_TYPE=cloud-dedicated
INFLUX_DB_CLUSTER_ID=your_cluster_id_here
INFLUX_DB_ACCOUNT_ID=your_account_id_here
INFLUX_DB_TOKEN=your_database_token_here
INFLUX_DB_MANAGEMENT_TOKEN=your_management_token_here
```

#### For Clustered InfluxDB:

You must provide `INFLUX_DB_PRODUCT_TYPE=clustered` and `INFLUX_DB_INSTANCE_URL`, plus one of these token combinations:

**Option 1: Database Token Only** (Query/Write operations only):

```env
INFLUX_DB_PRODUCT_TYPE=clustered
INFLUX_DB_INSTANCE_URL=https://your_cluster_host.com
INFLUX_DB_TOKEN=your_database_token_here
```

**Option 2: Management Token Only** (Database management only):

```env
INFLUX_DB_PRODUCT_TYPE=clustered
INFLUX_DB_INSTANCE_URL=https://your_cluster_host.com
INFLUX_DB_MANAGEMENT_TOKEN=your_management_token_here
```

**Option 3: Both Tokens** (Full functionality):

```env
INFLUX_DB_PRODUCT_TYPE=clustered
INFLUX_DB_INSTANCE_URL=https://your_cluster_host.com
INFLUX_DB_TOKEN=your_database_token_here
INFLUX_DB_MANAGEMENT_TOKEN=your_management_token_here
```

See corresponding `env.<instancetype>.example` for examples and detailed info.

---

### 2. Integration with MCP Clients

#### A. Local (npm install & run)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Build the server:**
   ```bash
   npm run build
   ```
3. **Configure your MCP client** to use the built server. Example (see `example-local.mcp.json`):
   ```json
   {
     "mcpServers": {
       "influxdb": {
         "command": "node",
         "args": ["/path/to/influx-mcp-standalone/build/index.js"],
         "env": {
           "INFLUX_DB_INSTANCE_URL": "http://localhost:8181/",
           "INFLUX_DB_TOKEN": "<YOUR_INFLUXDB_TOKEN>",
           "INFLUX_DB_PRODUCT_TYPE": "core"
         }
       }
     }
   }
   ```

#### B. Local (npx, no install/build required)

1. **Run directly with npx** (after publishing to npm, won't work yet):
   ```json
   {
     "mcpServers": {
       "influxdb": {
         "command": "npx",
         "args": ["-y", "@influxdata/influxdb3-mcp-server"],
         "env": {
           "INFLUX_DB_INSTANCE_URL": "http://localhost:8181/",
           "INFLUX_DB_TOKEN": "<YOUR_INFLUXDB_TOKEN>",
           "INFLUX_DB_PRODUCT_TYPE": "core"
         }
       }
     }
   }
   ```

#### C. Docker

Before running the Docker integration, you must build the Docker image:

```bash
# Option 1: Use docker compose (recommended)
docker compose build
# Option 2: Use npm script
npm run docker:build
```

**a) Docker with remote InfluxDB instance** (see `example-docker.mcp.json`):

```json
{
  "mcpServers": {
    "influxdb": {
      "command": "docker",
      "args": [
        "run",
        "--rm",
        "-i",
        "-e",
        "INFLUX_DB_INSTANCE_URL",
        "-e",
        "INFLUX_DB_TOKEN",
        "-e",
        "INFLUX_DB_PRODUCT_TYPE",
        "mcp/influxdb"
      ],
      "env": {
        "INFLUX_DB_INSTANCE_URL": "http://remote-influxdb-host:8181/",
        "INFLUX_DB_TOKEN": "<YOUR_INFLUXDB_TOKEN>",
        "INFLUX_DB_PRODUCT_TYPE": "core"
      }
    }
  }
}
```

**b) Docker with InfluxDB running in Docker on the same machine** (see `example-docker.mcp.json`):

Use `host.docker.internal` as the InfluxDB URL so the MCP server container can reach the InfluxDB container:

```json
{
  "mcpServers": {
    "influxdb": {
      "command": "docker",
      "args": [
        "run",
        "--rm",
        "-i",
        "--add-host=host.docker.internal:host-gateway",
        "-e",
        "INFLUX_DB_INSTANCE_URL",
        "-e",
        "INFLUX_DB_TOKEN",
        "-e",
        "INFLUX_DB_PRODUCT_TYPE",
        "influxdb-mcp-server"
      ],
      "env": {
        "INFLUX_DB_INSTANCE_URL": "http://host.docker.internal:8181/",
        "INFLUX_DB_TOKEN": "<YOUR_INFLUXDB_TOKEN>",
        "INFLUX_DB_PRODUCT_TYPE": "enterprise"
      }
    }
  }
}
```

---

## Example Usage

- Use your MCP client to call tools, resources, or prompts as described above.
- **Custom Context**: Edit the provided `context/database-context.md` file or remove it and create your own context file with "context" in the name (`.json`, `.txt`, `.md`) to provide database documentation. Use the `load_database_context` tool or `load-context` prompt to access it.
- See the `example-*.mcp.json` files for ready-to-use configuration templates:
  - `example-local.mcp.json` - Local development setup
  - `example-npx.mcp.json` - NPX-based setup
  - `example-docker.mcp.json` - Docker-based setup
  - `example-cloud-dedicated.mcp.json` - Cloud Dedicated with all variables
  - `example-clustered.mcp.json` - Clustered with all variables
  - `example-cloud-serverless.mcp.json` - Cloud Serverless configuration
- See the `env.example`, `env.cloud-dedicated.example`, `env.clustered.example`, and `env.cloud-serverless.example` files for environment variable templates.

---

## Support & Troubleshooting

- Use the `get_help` tool for built-in help and troubleshooting.
- For connection issues, check your environment variables and InfluxDB instance status.
- For advanced configuration, see the comments in the example `.env` and MCP config files.

---

## License

[MIT](LICENSE)
