# KodiPoint MCP: Property Management System
[![M8ven Score](https://m8ven.ai/badge/mcp/nascal3-kodipoint-mcp-server-74dpvn?v=42d2c3db1d2702ff776c033764ab6a8b)](https://m8ven.ai/mcp/nascal3-kodipoint-mcp-server-74dpvn?s=readme)

<p align="center">
  <a href="#" target="blank"><img src="./kodipoint_logo_mcp.png" width="360" alt="Kodipoint Logo" /></a>
</p>

**MCP Server** that exposes the KodiPoint property management REST API as MCP
tools. It is a thin HTTP proxy — it never touches the database directly and
preserves the API's JWT/org-scoped authorization.

## Transports

- **stdio**: spawned per-session by local MCP clients
  (Claude Desktop, Devin, etc.). All logs go to stderr so stdout stays
  clean for JSON-RPC.
- **http** (default): stateless Streamable HTTP endpoint at `POST /mcp`.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `MCP_TRANSPORT` | `stdio` | `stdio` or `http` |
| `MCP_HTTP_PORT` | `3100` | Port when using HTTP transport |
| `KODIPOINT_API_URL` | `http://localhost:3000/api/v1` | Kodipoint API base URL |
| `KODIPOINT_ACCESS_TOKEN` | — | Optional fallback JWT for tool calls |
| `LLM_PROVIDER` | `gemini` | LLM provider for `POST /chat` |
| `GEMINI_API_KEY` | — | Gemini API key (required for `/chat`) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model(s), comma-separated fallback list |
| `GEMINI_BASE_URL` | Google default | Optional Gemini API base URL override |

`.env` is loaded automatically at startup. Run `npm run setup` for an
interactive prompt that writes these values.

## Chat endpoint (`POST /chat`)

Thin orchestration endpoint for web clients (e.g. an Angular chat widget).
It runs the LLM + MCP tool loop in-process and returns one of:

```json
{ "type": "text", "message": "There are 3 unpaid invoices…" }
```

```json
{ "type": "redirect", "url": "/properties?search=2br", "message": "Here are matching properties." }
```

The client renders `message` as text, or calls `Router.navigateByUrl(url)`
for redirects — the URL carries the filters so the target page applies them.

Request body:

```json
{
  "message": "show me 2-bedroom apartments in Westlands",
  "history": [{ "role": "user", "content": "…" }],
  "accessToken": "<jwt>"
}
```

`history` is optional conversational context (client-managed, oldest first).
The JWT can also be sent as `Authorization: Bearer <jwt>` instead of
`accessToken`. The LLM decides when to answer with text vs. call the
virtual `navigate_to_page` tool that produces a redirect.

Requires `MCP_TRANSPORT=http` and a configured LLM key (`GEMINI_API_KEY`).
`GEMINI_MODEL` accepts a comma-separated list (e.g.
`gemini-3.5-flash-lite,gemini-3.5-flash`) — if a model is retired or unknown the
provider automatically falls back to the next one, so model churn on Google's
side won't break `/chat`.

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

87 tools across all API domains:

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
- **documents**: send tenant message (single/bulk), send invoice/receipt PDF (single/bulk) via email and/or SMS (6 tools)
- **reports**: 8 report endpoints (property income, rent owed, invoice summary, etc.)

Add more under `src/mcp/tools/` and register them in
`src/mcp/mcp-server.factory.ts`.

## Docker

```bash
# Build
docker build -t kodipoint-mcp-server .

# Run — stdio (default, for MCP clients that spawn the server)
docker run -i --rm \
  -e KODIPOINT_API_URL=https://api.example.com/api/v1 \
  -e KODIPOINT_ACCESS_TOKEN=<jwt> \
  kodipoint-mcp-server

# Run — HTTP transport on port 3100
docker run -d --name kodipoint-mcp -p 3100:3100 \
  -e MCP_TRANSPORT=http \
  -e KODIPOINT_API_URL=https://api.example.com/api/v1 \
  -e GEMINI_API_KEY=<key> \
  kodipoint-mcp-server

# Or via compose (defaults to HTTP transport behind nginx on port 80,
# reads .env if present)
docker compose up -d --build
```

Compose exposes the MCP server through nginx at `http://localhost/mcp` and
`http://localhost/chat`; the app itself is only reachable inside the Compose
network on port `3100`. Set `NGINX_HTTP_PORT` or `NGINX_HTTPS_PORT` to change
the published ports.

The image is a multi-stage `node:24-alpine` build; it runs as the non-root
`node` user and only ships `dist/` + production `node_modules`. All
configuration is via environment variables (see table above) — `.env` is
not copied into the image.

## Deployment with Portainer

You can deploy this MCP server to a Docker host using [Portainer](https://www.portainer.io) and the **Web Editor** option, which deploys a Docker Compose stack without needing files on disk.
### Docker Compose configuration
```yaml
services:
  kodipoint-mcp:
    image: nascal3/kodipoint-mcp-server:latest
    ports:
      - "3100:3100"
    environment:
      MCP_TRANSPORT: ${MCP_TRANSPORT:-http}
      MCP_HTTP_PORT: ${MCP_HTTP_PORT:-3100}
      KODIPOINT_API_URL: ${KODIPOINT_API_URL}
      # KODIPOINT_ACCESS_TOKEN: <jwt>        # optional fallback token
      LLM_PROVIDER: ${LLM_PROVIDER:-gemini}
      GEMINI_API_KEY: ${GEMINI_API_KEY}     # required for POST /chat
      GEMINI_MODEL: ${GEMINI_MODEL:-gemini-3.5-flash-lite}
    restart: unless-stopped

  nginx:
    image: nginx:1.27-alpine
    ports:
      - "${NGINX_HTTP_PORT:-8081}:80"
    configs:
      - source: nginx_conf
        target: /etc/nginx/conf.d/default.conf
    depends_on:
      - kodipoint-mcp
    restart: unless-stopped

configs:
  nginx_conf:
    content: |
      server_tokens off;
      map $$http_upgrade $$connection_upgrade {
          default upgrade;
          '' close;
      }
      upstream kodipoint_mcp {
          server kodipoint-mcp:3100;
          keepalive 32;
      }
      server {
          listen 80;
          server_name _;
          client_max_body_size 10m;
          gzip on;
          gzip_vary on;
          gzip_min_length 1024;
          gzip_types application/json application/javascript text/plain text/css text/xml application/xml;
          location / {
              proxy_pass http://kodipoint_mcp;
              proxy_http_version 1.1;
              proxy_set_header Connection "";
              proxy_set_header Host $$host;
              proxy_set_header X-Real-IP $$remote_addr;
              proxy_set_header X-Forwarded-For $$proxy_add_x_forwarded_for;
              proxy_set_header X-Forwarded-Proto $$scheme;
              proxy_connect_timeout 10s;
              proxy_send_timeout 60s;
              proxy_read_timeout 60s;
          }
      }
```

**Environment variables** — either paste them into Portainer's environment
field above the editor (key/value pairs) or inline them in the Compose
`environment:` block:

```env
MCP_TRANSPORT=http
MCP_HTTP_PORT=3100
NGINX_HTTP_PORT=8081
KODIPOINT_API_URL=http://<kodipoint-api-container-name>:3000/api/v1
KODIPOINT_ACCESS_TOKEN= # optional fallback token

# Gemini LLM variables
LLM_PROVIDER=gemini
GEMINI_API_KEY=<gemini-key>
GEMINI_MODEL=<preferred-gemini-model> # defaults to gemini-3.5-flash-lite
```

Notes:

- The stack publishes the MCP server through nginx on `${NGINX_HTTP_PORT:-8081}`
  (default `http://<host>:8081`); the app itself listens on `3100` inside
  the stack network.
- **Networking**: make sure the KodiPoint API container and this stack are on
  the **same Docker network**, and point `KODIPOINT_API_URL` at the API
  container's name (e.g. `http://kodipoint-nest-api:3000/api/v1`). If the API
  runs in a different stack, either join the networks or set an
  `external: true` network on both services.
- `GEMINI_API_KEY` is only needed if you use `POST /chat`.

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
