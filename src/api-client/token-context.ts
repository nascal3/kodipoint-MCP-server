import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';

/**
 * Per-request token context for the HTTP transport. The MCP controller wraps
 * each request in `run()`, so every tool call made while handling that
 * request sees the caller's bearer token — even across concurrent requests.
 */
export const tokenStorage = new AsyncLocalStorage<string | undefined>();

/**
 * Session-scoped token fallback, mainly for stdio transport where there are
 * no HTTP headers. Set via the `auth_set_token` tool or from
 * KODIPOINT_ACCESS_TOKEN at startup.
 */
@Injectable()
export class TokenStore {
  private token?: string;

  set(token: string): void {
    this.token = token;
  }

  clear(): void {
    this.token = undefined;
  }

  get(): string | undefined {
    return this.token;
  }
}
