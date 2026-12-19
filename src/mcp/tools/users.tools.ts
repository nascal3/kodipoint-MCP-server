import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema } from './common';

export function registerUserTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'users_get_me',
    {
      title: 'Get my profile',
      description: 'Get the authenticated user profile.',
      inputSchema: { accessToken: accessTokenSchema },
    },
    async ({ accessToken }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/users/me',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'users_update_me',
    {
      title: 'Update my profile',
      description:
        'Update the authenticated user profile. All fields are required by the API.',
      inputSchema: {
        accessToken: accessTokenSchema,
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        email: z.string().email(),
        phone: z.string(),
        address: z.string(),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: '/users/me',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'users_change_password',
    {
      title: 'Change my password',
      description: 'Change the authenticated user password.',
      inputSchema: {
        accessToken: accessTokenSchema,
        currentPassword: z.string(),
        newPassword: z.string().min(8),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/users/me/change-password',
          accessToken,
          body,
        }),
      ),
  );
}
