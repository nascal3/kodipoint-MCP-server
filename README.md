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

78 tools across all API domains:

- **auth**: `auth_login`, `auth_select_organization`
- **users**: `users_get_me`, `users_update_me`, `users_change_password`
- **organizations**: CRUD + member management (9 tools)
- **locations**: countries and cities CRUD (8 tools)
- **properties**: list/get/create/update/delete, portfolio occupancy, property tenants (7 tools)
- **property units & charges**: units CRUD + charge rates, charges CRUD (11 tools)
- **tenants**: list/search/get/create/update/delete/documents (7 tools)
- **tenancies**: list/get/assign/update notes/unassign (5 tools)
- **invoices**: preview/create/list/get/update/cancel/send (7 tools)
- **payments**: create/list/get/reverse/allocate + allocation lookups (7 tools)
- **receipts**: list/get/by-payment/create-for-payment (4 tools)
- **reports**: 8 report endpoints (property income, rent owed, invoice summary, etc.)

Add more under `src/mcp/tools/` and register them in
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
