import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const invoiceStatus = z.enum([
  'DRAFT',
  'ISSUED',
  'PARTIALLY_PAID',
  'PAID',
  'OVERDUE',
  'CANCELLED',
]);
const invoiceType = z.enum(['RENTAL', 'DEPOSIT']);
const deliveryChannel = z.enum(['EMAIL', 'SMS']);

const invoiceItem = z.object({
  description: z.string(),
  quantity: z.number().positive().optional(),
  unitAmount: z.number().positive(),
});

const createInvoiceShape = {
  tenancyId: uuid('Tenancy ID'),
  issueDate: z.string().describe('Issue date (ISO date)'),
  dueDate: z.string().describe('Due date (ISO date)'),
  notes: z.string().optional(),
  type: invoiceType.optional().describe('Defaults to RENTAL'),
  items: z
    .array(invoiceItem)
    .optional()
    .describe('Line items — required when type is DEPOSIT'),
};

export function registerInvoiceTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'invoices_preview',
    {
      title: 'Preview invoice',
      description:
        'Preview an invoice without persisting it (same payload as invoices_create).',
      inputSchema: {
        accessToken: accessTokenSchema,
        ...createInvoiceShape,
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/invoices/preview',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'invoices_create',
    {
      title: 'Create invoice',
      description: 'Create a new invoice for a tenancy.',
      inputSchema: {
        accessToken: accessTokenSchema,
        ...createInvoiceShape,
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/invoices',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'invoices_list',
    {
      title: 'List invoices',
      description: 'List invoices with optional filters.',
      inputSchema: {
        accessToken: accessTokenSchema,
        status: invoiceStatus.optional(),
        type: invoiceType.optional(),
        search: z.string().optional().describe('Search invoice number'),
        propertyId: uuid('Property ID').optional(),
        tenantId: uuid('Tenant ID').optional(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
        ...paginationShape,
      },
    },
    async ({ accessToken, ...query }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: '/invoices',
          accessToken,
          query,
        }),
      ),
  );

  server.registerTool(
    'invoices_get',
    {
      title: 'Get invoice',
      description: 'Get a single invoice by ID.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Invoice ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'GET',
          path: `/invoices/${id}`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'invoices_update',
    {
      title: 'Update invoice',
      description: 'Update invoice due date or notes.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Invoice ID'),
        dueDate: z.string().optional(),
        notes: z.string().optional(),
      },
    },
    async ({ accessToken, id, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'PATCH',
          path: `/invoices/${id}`,
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'invoices_cancel',
    {
      title: 'Cancel invoice',
      description: 'Cancel an invoice.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Invoice ID'),
      },
    },
    async ({ accessToken, id }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: `/invoices/${id}/cancel`,
          accessToken,
        }),
      ),
  );

  server.registerTool(
    'invoices_send',
    {
      title: 'Send invoice',
      description:
        'Send an invoice to the tenant via email and/or SMS.',
      inputSchema: {
        accessToken: accessTokenSchema,
        id: uuid('Invoice ID'),
        channels: z
          .array(deliveryChannel)
          .min(1)
          .describe('Delivery channels'),
      },
    },
    async ({ accessToken, id, channels }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: `/invoices/${id}/send`,
          accessToken,
          body: { channels },
        }),
      ),
  );
}
