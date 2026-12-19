# kodipoint-mcp-server

MCP server that exposes the Kodipoint property management REST API as MCP
tools. It is a thin HTTP proxy — it never touches the database directly and
preserves the API's JWT/org-scoped authorization.

## Transports

- **stdio** (default): spawned per-session by local MCP clients
  (Claude Desktop, Devin, etc.). All logs go to stderr so stdout stays
  clean for JSON-RPC.
- **http**: stateless Streamable HTTP endpoint at `POST /mcp`.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `MCP_TRANSPORT` | `stdio` | `stdio` or `http` |
| `MCP_HTTP_PORT` | `3100` | Port when using HTTP transport |
| `KODIPOINT_API_URL` | `http://localhost:3000/api/v1` | Kodipoint API base URL |
| `KODIPOINT_ACCESS_TOKEN` | — | Optional fallback JWT for tool calls |

## Auth flow

1. Call `auth_login` with `{ email, password }`.
2. If the response contains `requiresOrganizationSelection`, call
   `auth_select_organization` with the returned `selectionToken` and
   `organizationId`.
3. Pass the resulting `accessToken` to subsequent tool calls (or set
   `KODIPOINT_ACCESS_TOKEN` to skip passing it).

## Tools

- `auth_login`, `auth_select_organization`
- `properties_list`, `properties_get`, `properties_create`

Add more domains under `src/mcp/tools/` and register them in
`src/mcp/mcp-server.factory.ts`.

## Development

```bash
npm install
npm run start:dev   # stdio mode
npm test            # unit tests
npm run build
```

HTTP mode:

```bash
MCP_TRANSPORT=http npm run start:dev
```
