import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const tenancyStatus = z.enum(['ACTIVE', 'NOTICE', 'ENDED']);

export function registerTenancyTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'tenancies_list',
    {
      title: 'List tenancies',
      description: 'List tenancy records for the authenticated organization.',
      inputSchema: {
        accessToken: accessTokenSchema,
        status: tenancyStatus.optional(),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/tenancies',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'tenancies_get',
    {
      title: 'Get tenancy',
      description: 'Get a single tenancy by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenancy ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/tenancies/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'tenancies_assign',
    {
      title: 'Assign tenant to property',
      description:
        'Create a tenancy assigning a tenant to a property unit.',
      inputSchema: {
        accessToken: accessTokenSchema,
        tenantId: uuid('Tenant ID'),
        propertyId: uuid('Property ID'),
        propertyUnit: z.string().describe('Unit identifier, e.g. A-12'),
        status: tenancyStatus,
        startDate: z.string().describe('Start date (ISO date)'),
        notes: z.string().optional(),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/tenancies',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'tenancies_update_notes',
    {
      title: 'Update tenancy notes',
      description: 'Update the notes on a tenancy.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenancy ID'),
        notes: z.string().describe('New notes content'),
      },
    },
    async ({ accessToken, id, notes }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/tenancies/${id}/notes`,
          accessToken,
          body: { notes },
        }),
      ),
  );

  server.registerTool(
    'tenancies_unassign',
    {
      title: 'End tenancy',
      description: 'Unassign a tenant from a property unit (ends the tenancy).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenancy ID'),
        endDate: z.string().describe('End date (ISO date)'),
      },
    },
    async ({ accessToken, id, endDate }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/tenancies/${id}/unassign`,
          accessToken,
          body: { endDate },
        }),
      ),
  );
}
