import { describe, expect, it, vi } from 'vitest';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import type { ApiClientService } from '@/api-client/api-client.service';
import { TokenStore } from '@/api-client/token-context';
import { McpServerFactory } from './mcp-server.factory';

const HINTS = [
  'readOnlyHint',
  'destructiveHint',
  'idempotentHint',
  'openWorldHint',
] as const;

describe('MCP tool annotations', () => {
  it('sets all four boolean hints for every registered tool', () => {
    const apiClient = { request: vi.fn() } as unknown as ApiClientService;
    const server = new McpServerFactory(apiClient, new TokenStore()).create();
    const tools = (
      server as unknown as {
        _registeredTools: Record<string, { annotations?: ToolAnnotations }>;
      }
    )._registeredTools;
    const entries = Object.entries(tools);

    expect(entries).toHaveLength(87);
    for (const [name, tool] of entries) {
      for (const hint of HINTS) {
        expect(typeof tool.annotations?.[hint], `${name}.${hint}`).toBe(
          'boolean',
        );
      }
    }
  });

  it('matches read, write, destructive, and local-session behavior', () => {
    const apiClient = { request: vi.fn() } as unknown as ApiClientService;
    const server = new McpServerFactory(apiClient, new TokenStore()).create();
    const tools = (
      server as unknown as {
        _registeredTools: Record<string, { annotations: ToolAnnotations }>;
      }
    )._registeredTools;

    expect(tools.users_get_me.annotations).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    });
    expect(tools.invoices_preview.annotations).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    });
    expect(tools.properties_create.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    });
    expect(tools.properties_update.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    });
    expect(tools.properties_delete.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    });
    expect(tools.payments_reverse.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true,
    });
    expect(tools.auth_token_status.annotations).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    });
  });
});
