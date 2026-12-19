import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';

export function registerAuthTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'auth_login',
    {
      title: 'Login',
      description:
        'Authenticate a Kodipoint manager with email and password. Returns an access token, and possibly a selectionToken plus organizations list if the user belongs to multiple organizations — in that case call auth_select_organization next.',
      inputSchema: {
        email: z.string().email().describe('Manager email address'),
        password: z.string().min(1).describe('Manager password'),
      },
    },
    async ({ email, password }) => {
      const result = await apiClient.request({
        method: 'POST',
        path: '/auth/login',
        body: { email, password },
      });
      return toToolResult(result);
    },
  );

  server.registerTool(
    'auth_select_organization',
    {
      title: 'Select organization',
      description:
        'Exchange a selectionToken from auth_login for an access token scoped to a specific organization. Required when the user belongs to multiple organizations.',
      inputSchema: {
        selectionToken: z
          .string()
          .describe('Short-lived selection token returned by auth_login'),
        organizationId: z.string().uuid().describe('Organization ID to sign in to'),
      },
    },
    async ({ selectionToken, organizationId }) => {
      const result = await apiClient.request({
        method: 'POST',
        path: '/auth/select-organization',
        body: { selectionToken, organizationId },
      });
      return toToolResult(result);
    },
  );
}
