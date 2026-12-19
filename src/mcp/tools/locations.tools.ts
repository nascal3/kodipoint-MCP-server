import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, uuid } from './common';

export function registerLocationTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  // Countries
  server.registerTool(
    'locations_list_countries',
    {
      title: 'List countries',
      description: 'List all countries.',
      inputSchema: { accessToken: accessTokenSchema },
    },
    async ({ accessToken }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/locations/countries',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'locations_create_country',
    {
      title: 'Create country',
      description: 'Create a new country.',
      inputSchema: {
        accessToken: accessTokenSchema,
        name: z.string(),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/locations/countries',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'locations_update_country',
    {
      title: 'Update country',
      description: 'Update a country (partial).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Country ID'),
        name: z.string().optional(),
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/locations/countries/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'locations_delete_country',
    {
      title: 'Delete country',
      description: 'Delete a country.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Country ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/locations/countries/${id}`,
          accessToken,
        }),
      ),
  );

  // Cities
  server.registerTool(
    'locations_list_cities',
    {
      title: 'List cities',
      description: 'List cities, optionally filtered by country.',
      inputSchema: {
        accessToken: accessTokenSchema,
        countryId: uuid('Country ID').optional(),
      },
    },
    async ({ accessToken, countryId }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: countryId
            ? `/locations/countries/${countryId}/cities`
            : '/locations/cities',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'locations_create_city',
    {
      title: 'Create city',
      description: 'Create a new city.',
      inputSchema: {
        accessToken: accessTokenSchema,
        name: z.string(),
        countryId: uuid('Country ID'),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/locations/cities',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'locations_update_city',
    {
      title: 'Update city',
      description: 'Update a city (partial).',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('City ID'),
        name: z.string().optional(),
        countryId: uuid('Country ID').optional(),
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/locations/cities/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'locations_delete_city',
    {
      title: 'Delete city',
      description: 'Delete a city.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('City ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'DELETE',
          path: `/locations/cities/${id}`,
          accessToken,
        }),
      ),
  );
}
