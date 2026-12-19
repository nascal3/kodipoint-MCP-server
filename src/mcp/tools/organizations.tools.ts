import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const orgFields = {
  name: z.string().optional(),
  officeAddress: z.string().nullable().optional(),
  billingPhone: z.string().optional(),
  billingEmail: z.string().email().optional(),
  billingAddress: z.string().optional(),
};

const permissions = z
  .array(z.string())
  .describe('Permission strings, e.g. properties:read, invoices:write');

export function registerOrganizationTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'organizations_create',
    {
      title: 'Create organization',
      description: 'Create a new organization.',
      inputSchema: {
        accessToken: accessTokenSchema,
        name: z.string(),
        officeAddress: z.string().nullable().optional(),
        billingPhone: z.string(),
        billingEmail: z.string().email(),
        billingAddress: z.string(),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/organizations',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'organizations_get_current',
    {
      title: 'Get current organization',
      description: 'Get the organization the token is scoped to.',
      inputSchema: { accessToken: accessTokenSchema },
    },
    async ({ accessToken }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/organizations/current',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'organizations_update_current',
    {
      title: 'Update current organization',
      description: 'Update the current organization (partial).',
      inputSchema: { accessToken: accessTokenSchema, ...orgFields },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: '/organizations/current',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'organizations_get_permissions',
    {
      title: 'Get my permissions',
      description: 'List permissions of the authenticated member.',
      inputSchema: { accessToken: accessTokenSchema },
    },
    async ({ accessToken }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/organizations/permissions',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'organizations_list_members',
    {
      title: 'List organization members',
      description: 'List members of the current organization.',
      inputSchema: {
        accessToken: accessTokenSchema,
        search: z.string().optional(),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/organizations/members',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'organizations_add_member',
    {
      title: 'Add organization member',
      description:
        'Invite/add a member to the current organization with permissions.',
      inputSchema: {
        accessToken: accessTokenSchema,
        email: z.string().email(),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        password: z.string().min(8).optional(),
        phone: z.string().optional(),
        address: z.string().optional(),
        permissions,
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/organizations/members',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'organizations_update_member_permissions',
    {
      title: 'Update member permissions',
      description: 'Replace the permission set of an organization member.',
      inputSchema: {
        accessToken: accessTokenSchema,
        memberId: uuid('Member ID'),
        permissions,
      },
    },
    async ({ accessToken, memberId, permissions: perms }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/organizations/members/${memberId}/permissions`,
          accessToken,
          body: { permissions: perms },
        }),
      ),
  );

  server.registerTool(
    'organizations_update_member_status',
    {
      title: 'Update member status',
      description: 'Activate or deactivate an organization member.',
      inputSchema: {
        accessToken: accessTokenSchema,
        memberId: uuid('Member ID'),
        status: z.enum(['ACTIVE', 'INACTIVE']),
      },
    },
    async ({ accessToken, memberId, status }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/organizations/members/${memberId}/status`,
          accessToken,
          body: { status },
        }),
      ),
  );

  server.registerTool(
    'organizations_remove_member',
    {
      title: 'Remove organization member',
      description: 'Remove a member from the current organization.',
      inputSchema: {
        accessToken: accessTokenSchema,
        memberId: uuid('Member ID'),
      },
    },
    async ({ accessToken, memberId }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/organizations/members/${memberId}`,
          accessToken,
        }),
      ),
  );
}
