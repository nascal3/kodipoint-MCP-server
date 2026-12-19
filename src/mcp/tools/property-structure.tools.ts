import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const propertyUseType = z.enum(['RESIDENTIAL', 'COMMERCIAL', 'MIXED']);
const unitStatus = z.enum([
  'AVAILABLE',
  'OCCUPIED',
  'NOTICE',
  'MAINTENANCE',
  'UNAVAILABLE',
  'ARCHIVED',
]);
const billingFrequency = z.enum([
  'MONTHLY',
  'QUARTERLY',
  'BI_ANNUALLY',
  'ANNUALLY',
]);

export function registerPropertyStructureTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  // ---- Property units ----
  server.registerTool(
    'property_units_list',
    {
      title: 'List property units',
      description: 'List units, optionally filtered by property.',
      inputSchema: {
        accessToken: accessTokenSchema,
        propertyId: uuid('Property ID').optional(),
        propertyUseType: propertyUseType.optional(),
        status: unitStatus.optional(),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/properties/units',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'property_units_get',
    {
      title: 'Get property unit',
      description: 'Get a single property unit by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Unit ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/properties/units/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'property_units_create',
    {
      title: 'Create property unit',
      description: 'Create a unit under a property.',
      inputSchema: {
        accessToken: accessTokenSchema,
        propertyId: uuid('Property ID'),
        propertyUseType,
        unitNumber: z.string().describe('Unit number or identifier'),
        bedroomCount: z.number().int().min(0),
        status: unitStatus,
        marketRent: z.number().min(0),
        billingFrequency,
        propertyChargeIds: z.array(uuid('Charge ID')).optional(),
        propertyCharges: z
          .array(
            z.object({
              propertyChargeId: uuid('Charge ID'),
              amount: z.number().min(0).optional(),
            }),
          )
          .optional()
          .describe('Charges with optional per-unit amount overrides'),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/properties/units',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'property_units_update',
    {
      title: 'Update property unit',
      description: 'Update a property unit (partial).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Unit ID'),
        propertyUseType: propertyUseType.optional(),
        unitNumber: z.string().optional(),
        bedroomCount: z.number().int().min(0).optional(),
        status: unitStatus.optional(),
        marketRent: z.number().min(0).optional(),
        billingFrequency: billingFrequency.optional(),
        propertyChargeIds: z.array(uuid('Charge ID')).optional(),
        propertyCharges: z
          .array(
            z.object({
              propertyChargeId: uuid('Charge ID'),
              amount: z.number().min(0).optional(),
            }),
          )
          .optional(),
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/properties/units/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'property_units_update_charge_rate',
    {
      title: 'Update unit charge rate',
      description:
        'Update the rate of a specific charge on a property unit.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Unit ID'),
        propertyChargeId: uuid('Property charge ID'),
        amount: z.number().min(0),
        effectiveFrom: z
          .string()
          .describe('Date the new rate takes effect (ISO date)'),
      },
    },
    async ({ accessToken, id, propertyChargeId, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/properties/units/${id}/charges/${propertyChargeId}/rate`,
          accessToken,
          body: { ...body },
        }),
      ),
  );

  server.registerTool(
    'property_units_delete',
    {
      title: 'Delete property unit',
      description: 'Delete a property unit.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Unit ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/properties/units/${id}`,
          accessToken,
        }),
      ),
  );

  // ---- Property charges ----
  server.registerTool(
    'property_charges_list',
    {
      title: 'List property charges',
      description: 'List recurring charges defined on properties.',
      inputSchema: {
        accessToken: accessTokenSchema,
        propertyId: uuid('Property ID').optional(),
        isActive: z.boolean().optional(),
        name: z.string().optional().describe('Partial name match'),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/properties/charges',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'property_charges_get',
    {
      title: 'Get property charge',
      description: 'Get a single property charge by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Charge ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/properties/charges/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'property_charges_create',
    {
      title: 'Create property charges',
      description:
        'Create one or more recurring charges on a property.',
      inputSchema: {
        accessToken: accessTokenSchema,
        charges: z
          .array(
            z.object({
              propertyId: uuid('Property ID'),
              name: z.string(),
              description: z.string().optional(),
              amount: z.number(),
              isActive: z.boolean(),
            }),
          )
          .min(1),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/properties/charges',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'property_charges_update',
    {
      title: 'Update property charge',
      description: 'Update a property charge (partial).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Charge ID'),
        name: z.string().optional(),
        description: z.string().optional(),
        amount: z.number().optional(),
        isActive: z.boolean().optional(),
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/properties/charges/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'property_charges_delete',
    {
      title: 'Delete property charge',
      description: 'Delete a property charge.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Charge ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/properties/charges/${id}`,
          accessToken,
        }),
      ),
  );
}
