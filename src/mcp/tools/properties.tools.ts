import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';

const accessTokenSchema = z
  .string()
  .optional()
  .describe(
    'JWT access token from auth_login. Optional if KODIPOINT_ACCESS_TOKEN is configured on the server.',
  );

const propertyStatus = z.enum([
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
  'MAINTENANCE',
]);
const propertyUseType = z.enum(['RESIDENTIAL', 'COMMERCIAL', 'MIXED']);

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
        status: z
          .array(propertyStatus)
          .optional()
          .describe('Filter by property status'),
        propertyUseType: propertyUseType
          .optional()
          .describe('Filter by property use type'),
        name: z
          .string()
          .optional()
          .describe('Filter by property name (partial, case-insensitive)'),
        country: z.string().uuid().optional().describe('Filter by country ID'),
        page: z.number().int().positive().optional(),
        limit: z.number().int().positive().optional(),
      },
    },
    async ({ accessToken, ...query }) => {
      const result = await apiClient.request({
        method: 'GET',
        path: '/properties',
        accessToken,
        query,
      });
      return toToolResult(result);
    },
  );

  server.registerTool(
    'properties_get',
    {
      title: 'Get property',
      description: 'Get a single property by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: z.string().uuid().describe('Property ID'),
      },
    },
    async ({ accessToken, id }) => {
      const result = await apiClient.request({
        method: 'GET',
        path: `/properties/${id}`,
        accessToken,
      });
      return toToolResult(result);
    },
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
        countryId: z.string().uuid().describe('Country ID'),
        currency: z.string().describe('Currency code, e.g. KES'),
        description: z.string().optional(),
      },
    },
    async ({ accessToken, ...body }) => {
      const result = await apiClient.request({
        method: 'POST',
        path: '/properties',
        accessToken,
        body,
      });
      return toToolResult(result);
    },
  );
}
