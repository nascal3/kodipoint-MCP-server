import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, uuid } from './common';

export function registerReceiptTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'receipts_list',
    {
      title: 'List receipts',
      description: 'List receipts with optional filters.',
      inputSchema: {
        accessToken: accessTokenSchema,
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
        search: z
          .string()
          .optional()
          .describe('Search by receipt number or tenant name'),
        invoiceId: uuid('Invoice ID').optional(),
        page: z.number().int().min(1),
        limit: z.number().int().min(1),
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/receipts',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'receipts_get',
    {
      title: 'Get receipt',
      description: 'Get a single receipt by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Receipt ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/receipts/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'receipts_list_by_payment',
    {
      title: 'List receipts for payment',
      description: 'List receipts generated for a payment.',
      inputSchema: {
        accessToken: accessTokenSchema,
        paymentId: uuid('Payment ID'),
      },
    },
    async ({ accessToken, paymentId }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/receipts/payment/${paymentId}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'receipts_create_for_payment',
    {
      title: 'Create receipt for payment',
      description:
        'Generate a receipt for a successful payment.',
      inputSchema: {
        accessToken: accessTokenSchema,
        paymentId: uuid('Payment ID'),
      },
    },
    async ({ accessToken, paymentId }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: `/receipts/payment/${paymentId}`,
          accessToken,
        }),
      ),
  );
}
