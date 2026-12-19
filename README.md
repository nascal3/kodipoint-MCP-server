# KodiPoint: Property Management System (MCP server)

<p align="center">
  <a href="#" target="blank"><img src="./kodipoint_logo_mcp.png" width="360" alt="Kodipoint Logo" /></a>
</p>

MCP server that exposes the KodiPoint property management REST API as MCP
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

The MCP server forwards a JWT to the Kodipoint API. Token resolution order
for every proxied call:

1. `accessToken` argument on the tool call (explicit override)
2. `Authorization: Bearer <jwt>` header on the MCP HTTP request
   (per-request, via async context — HTTP transport only)
3. Session token set by `auth_set_token` or seeded from
   `KODIPOINT_ACCESS_TOKEN` at startup (stdio transport)
4. `KODIPOINT_ACCESS_TOKEN` env fallback

### HTTP transport

Send the JWT as a normal bearer header on MCP requests:

```bash
curl -X POST http://localhost:3100/mcp \
  -H 'Authorization: Bearer <jwt>' \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

### stdio transport

stdio has no headers, so either set `KODIPOINT_ACCESS_TOKEN` in the MCP
client's env config, or call `auth_set_token` once per session after
`auth_login`/`auth_select_organization`. `auth_token_status` reports
whether a token is set (it never reveals the token).

New auth tools: `auth_set_token`, `auth_clear_token`, `auth_token_status`.

## Tools

81 tools across all API domains:

- **auth**: `auth_login`, `auth_select_organization`, `auth_set_token`, `auth_clear_token`, `auth_token_status`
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

## Stay in touch

- Author - [Caleb Nasio](mailto:calebnasio@proton.me)
- Profile - [linkedin.com/in/caleb-nasio/](https://www.linkedin.com/in/caleb-nasio/)