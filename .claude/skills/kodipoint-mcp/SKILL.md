---
name: kodipoint-mcp
description: KodiPoint MCP server — NestJS app that proxies the KodiPoint property-management REST API as MCP tools, plus a POST /chat LLM endpoint. Use when working on MCP tools, the API client, auth/token flow, chat/LLM integration, transports (stdio/http), tests, Docker, or publishing.
---

# KodiPoint MCP Server

NestJS 12 + TypeScript MCP server that exposes the KodiPoint property
management REST API as MCP tools. It is a **thin HTTP proxy** — it never
touches a database and preserves the API's JWT/org-scoped authorization.

- Package: `kodipoint-mcp-server` v0.0.1 (private, UNLICENSED)
- Runtime: Node 24 (local dev on v24.18; Docker image `node:24-alpine`)
- Module system: `nodenext`/`nodenext`, `strict`, decorators enabled
- Path alias: `@/*` → `src/*` (both tsconfig `paths` and vitest alias)

## Commands

```bash
npm run build          # nest build -> dist/ (entry: dist/main.js)
npm run start:dev      # watch mode, stdio transport
npm run start:prod     # node dist/main
npm test               # vitest run (unit: src/**/*.spec.ts, test/**/*.spec.ts)
npm run test:e2e       # vitest --config ./vitest.config.e2e.ts
npm run lint           # oxlint --type-aware src/ test/
npm run format         # prettier --write
npm run setup          # interactive .env writer (scripts/setup.ts)
```

## Architecture

```
main.ts                 bootstrap: silent Nest app -> picks transport -> stdio | http
app.module.ts           imports ConfigModule, McpModule, ChatModule
config/configuration.ts loadConfig(): all env -> AppConfig (APP_CONFIG token)
api-client/             ApiClientService (fetch wrapper), token-context.ts
mcp/                    McpService (stdio connect on init), McpServerFactory,
                        mcp.controller.ts (POST /mcp, HTTP transport),
                        tools/*.tools.ts (one register*Tools fn per domain)
chat/                   POST /chat — in-process LLM + MCP tool loop (Gemini)
common/stderr.logger.ts StderrLogger — stdout reserved for JSON-RPC on stdio
```

### Transports (`MCP_TRANSPORT`)

- **stdio** (default): `McpService.onModuleInit` connects a
  `StdioServerTransport`. stdout is the JSON-RPC stream — ALL logging must go
  to stderr (use `StderrLogger`; never `console.log` in request paths).
- **http**: Nest express app listens on `MCP_HTTP_PORT` (default 3100);
  `POST /mcp` is a stateless Streamable HTTP endpoint. Each request is wrapped
  in `tokenStorage.run()` (AsyncLocalStorage) so the caller's
  `Authorization: Bearer` JWT reaches every tool call in that request.

### Token resolution order (ApiClientService.request)

1. `accessToken` arg on the tool call (explicit override)
2. `tokenStorage` per-request header token (HTTP transport only)
3. `TokenStore` session token — set by `auth_set_token` or seeded from
   `KODIPOINT_ACCESS_TOKEN` at startup (stdio)
4. `KODIPOINT_ACCESS_TOKEN` env fallback

### Adding MCP tools

1. Create/edit `src/mcp/tools/<domain>.tools.ts` exporting
   `registerXTools(server, apiClient, ...)`.
2. Call `server.registerTool(name, { title, description, inputSchema },
   handler)` — inputSchema is a **zod** raw shape (`z.string().uuid()`, etc.;
   see `tools/common.ts` for `accessTokenSchema`, `uuid()`, `paginationShape`).
3. Handler calls `apiClient.request({ method, path, query, body,
   accessToken })` and returns `toToolResult(result)` from
   `src/mcp/tool-result.ts` (converts ApiResult -> CallToolResult, sets
   `isError` on non-2xx; `isUnauthorizedResult` detects `HTTP 401:` text).
4. Register the module in `McpServerFactory.create()`
   (`src/mcp/mcp-server.factory.ts`) — used by BOTH transports and by
   `ChatService`, which spins up an in-memory MCP client per chat request.

Current domains (81 tools): auth(5), users(3), organizations(9),
locations(8), properties(7), property-structure/units+charges(11),
tenants(7), tenancies(5), invoices(7), payments(7), receipts(4),
reports(8 — registered in a loop over a descriptor array).

### Chat endpoint (`POST /chat`, http transport only)

`ChatService` builds an MCP `Client` over `InMemoryTransport` against
`McpServerFactory.create()`, runs a tool loop (max 8 iterations) with the
Gemini provider (`src/chat/llm/gemini.provider.ts`, model fallback list from
`GEMINI_MODEL` comma-separated). Response is `{type:'text'}` or
`{type:'redirect', url}` via the virtual `navigate_to_page` tool. 401 tool
results are surfaced specially (`isUnauthorizedResult`). Requires
`GEMINI_API_KEY`; without it `/chat` returns a text notice.

## Configuration (env)

See `src/config/configuration.ts` + `.env.example`. Key vars:
`MCP_TRANSPORT`, `MCP_HTTP_PORT`, `KODIPOINT_API_URL`,
`KODIPOINT_ACCESS_TOKEN`, `LLM_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`,
`GEMINI_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`.
`.env` is loaded via `process.loadEnvFile('.env')` (optional, no-op if
absent). Never commit `.env`.

## Conventions & gotchas

- Tool handlers are thin: validate with zod, call `apiClient.request`, wrap
  with `toToolResult`. No DB access, no business logic.
- Query arrays serialize as repeated params (`?key=a&key=b`).
- Non-JSON API responses (file downloads) return raw text.
- `fetch` failures return `{ok:false, status:0}` rather than throwing.
- stdio + Docker: use `docker run -i` so stdin/stdout stay attached.
- Docker: multi-stage `node:24-alpine`, non-root `node` user, only `dist/` +
  prod `node_modules` shipped; `.env` NOT baked in — pass env at runtime.
  Compose file defaults to `MCP_TRANSPORT=http`.

## Testing

- Unit specs colocated: `src/**/*.spec.ts` (vitest, `@/` alias configured).
- Follow existing spec style; `api-client.service.spec.ts` and
  `gemini.provider.spec.ts` are good references.

## Publishing

Docker Hub image: `docker build -t <user>/kodipoint-mcp-server:latest .`
then `docker login` + `docker push`. README has a Docker section.
