import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const propertyStatus = z.enum([
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
  'MAINTENANCE',
]);
const propertyUseType = z.enum(['RESIDENTIAL', 'COMMERCIAL', 'MIXED']);

const propertyFields = {
  name: z.string().optional(),
  propertyUseType: propertyUseType.optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  status: propertyStatus.optional(),
  countryId: uuid('Country ID').optional(),
  currency: z.string().optional(),
  description: z.string().optional(),
};

export function registerPropertyTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'properties_list',
    {
      title: 'List properties',
      description:
        'List properties for the authenticated manager/organization with optional filters.',
      inputSchema: {
        accessToken: accessTokenSchema,
        status: z.array(propertyStatus).optional(),
        propertyUseType: propertyUseType.optional(),
        name: z
          .string()
          .optional()
          .describe('Filter by property name (partial, case-insensitive)'),
        country: uuid('Country ID').optional(),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/properties',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'properties_portfolio_occupancy',
    {
      title: 'Portfolio occupancy',
      description: 'Get portfolio occupancy statistics.',
      inputSchema: { accessToken: accessTokenSchema },
    },
    async ({ accessToken }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/properties/portfolio-occupancy',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'properties_get',
    {
      title: 'Get property',
      description: 'Get a single property by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Property ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/properties/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'properties_list_tenants',
    {
      title: 'List property tenants',
      description:
        'List active tenants for a property with pagination and search.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Property ID'),
        search: z
          .string()
          .optional()
          .describe('Match tenant name or phone'),
        ...paginationShape,
      },
    },
    async ({ accessToken, id, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/properties/${id}/tenants`,
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'properties_create',
    {
      title: 'Create property',
      description: 'Create a new property for the authenticated organization.',
      inputSchema: {
        accessToken: accessTokenSchema,
        name: z.string().describe('Property name'),
        propertyUseType: propertyUseType.describe('Property use type'),
        addressLine1: z.string().describe('First line of the address'),
        addressLine2: z.string().optional(),
        city: z.string().describe('City'),
        state: z.string().optional(),
        postalCode: z.string().optional(),
        status: propertyStatus.describe('Property status'),
        countryId: uuid('Country ID'),
        currency: z.string().describe('Currency code, e.g. KES'),
        description: z.string().optional(),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/properties',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'properties_update',
    {
      title: 'Update property',
      description: 'Update a property (partial).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Property ID'),
        ...propertyFields,
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/properties/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'properties_delete',
    {
      title: 'Delete property',
      description: 'Delete/archive a property.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Property ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/properties/${id}`,
          accessToken,
        }),
      ),
  );
}
