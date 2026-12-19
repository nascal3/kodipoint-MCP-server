import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, uuid } from './common';

const paymentMethod = z.enum([
  'CASH',
  'MPESA',
  'BANK_TRANSFER',
  'CARD',
  'CHEQUE',
  'OTHER',
]);

const allocation = z.object({
  invoiceId: uuid('Invoice ID'),
  amount: z.number().positive(),
});

export function registerPaymentTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'payments_create',
    {
      title: 'Record payment',
      description:
        'Record a payment against an invoice, optionally split across multiple invoices via allocations.',
      inputSchema: {
        accessToken: accessTokenSchema,
        invoiceId: uuid('Invoice ID the payment is recorded against'),
        amount: z.number().positive(),
        paymentDate: z.string().describe('Payment date (ISO date)'),
        paymentMethod,
        notes: z.string().optional(),
        allocations: z
          .array(allocation)
          .optional()
          .describe('Split payment across invoices'),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/payments',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'payments_list',
    {
      title: 'List payments',
      description: 'List payments for the authenticated organization.',
      inputSchema: { accessToken: accessTokenSchema },
    },
    async ({ accessToken }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/payments',
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'payments_get',
    {
      title: 'Get payment',
      description: 'Get a single payment by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Payment ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/payments/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'payments_reverse',
    {
      title: 'Reverse payment',
      description: 'Reverse a previously recorded payment.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Payment ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: `/payments/${id}/reverse`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'payments_allocate',
    {
      title: 'Allocate payment to invoice',
      description:
        'Allocate (part of) an existing payment to an invoice.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Payment ID'),
        invoiceId: uuid('Invoice ID'),
        amount: z.number().positive(),
        notes: z.string().optional(),
        idempotencyKey: z.string().optional(),
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: `/payments/${id}/allocations`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'payment_allocations_list_by_payment',
    {
      title: 'List allocations for payment',
      description: 'List invoice allocations for a payment.',
      inputSchema: {
        accessToken: accessTokenSchema,
        paymentId: uuid('Payment ID'),
      },
    },
    async ({ accessToken, paymentId }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/payment-allocations/payment/${paymentId}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'payment_allocations_list_by_invoice',
    {
      title: 'List allocations for invoice',
      description: 'List payment allocations against an invoice.',
      inputSchema: {
        accessToken: accessTokenSchema,
        invoiceId: uuid('Invoice ID'),
      },
    },
    async ({ accessToken, invoiceId }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/payment-allocations/invoice/${invoiceId}`,
          accessToken,
        }),
      ),
  );
}
