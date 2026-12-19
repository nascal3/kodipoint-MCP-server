import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const tenantStatus = z.enum(['ACTIVE', 'NOTICE', 'ENDED']);
const identificationDoc = z.enum(['NATIONAL_ID', 'PASSPORT']);

const tenantFields = {
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  identificationDoc: identificationDoc.optional(),
  identificationDocNumber: z.string().optional(),
  address: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  emergencyContactRelationship: z.string().optional(),
  status: tenantStatus.optional(),
};

export function registerTenantTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'tenants_list',
    {
      title: 'List tenants',
      description: 'List tenants for the authenticated organization.',
      inputSchema: {
        accessToken: accessTokenSchema,
        status: tenantStatus.optional().describe('Filter by tenancy status'),
        name: z.string().optional().describe('Filter by name'),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/tenants',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'tenants_search',
    {
      title: 'Search tenants',
      description: 'Search tenants by a free-text query.',
      inputSchema: {
        accessToken: accessTokenSchema,
        q: z.string().describe('Search query'),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/tenants/search',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'tenants_get',
    {
      title: 'Get tenant',
      description: 'Get a single tenant by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenant ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/tenants/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'tenants_create',
    {
      title: 'Create tenant',
      description: 'Create a new tenant.',
      inputSchema: {
        accessToken: accessTokenSchema,
        firstName: z.string(),
        lastName: z.string(),
        email: z.string().email(),
        phone: z.string().describe('Phone number, E.164 format'),
        identificationDocNumber: z.string(),
        identificationDoc: identificationDoc
          .optional()
          .describe('Defaults to NATIONAL_ID'),
        address: z.string().optional(),
        emergencyContactName: z.string(),
        emergencyContactPhone: z.string(),
        emergencyContactRelationship: z
          .string()
          .describe('Relationship to tenant, e.g. Spouse'),
        status: tenantStatus.optional(),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/tenants',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'tenants_update',
    {
      title: 'Update tenant',
      description: 'Update an existing tenant (partial update).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenant ID'),
        ...tenantFields,
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/tenants/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'tenants_delete',
    {
      title: 'Delete tenant',
      description: 'Delete/archive a tenant.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenant ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/tenants/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'tenants_list_documents',
    {
      title: 'List tenant documents',
      description: 'List documents associated with a tenant.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Tenant ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/tenants/${id}/documents`,
          accessToken,
        }),
      ),
  );
}
