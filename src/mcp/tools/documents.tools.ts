import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '@/api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, uuid } from './common';

const deliveryChannel = z.enum(['EMAIL', 'SMS']);

const sendDocumentShape = {
  to: z
    .string()
    .optional()
    .describe(
      'Override recipient — email address for EMAIL, phone number for SMS. Defaults to the tenant contact on the record.',
    ),
  subject: z.string().max(200).optional(),
  message: z
    .string()
    .max(2000)
    .describe('Message included with the document'),
};

const bulkSendDocumentsShape = {
  documentIds: z
    .array(z.string().uuid())
    .min(1)
    .max(200)
    .describe('IDs of the documents to send'),
  channels: z
    .array(deliveryChannel)
    .min(1)
    .describe('Delivery channels'),
};

export function registerDocumentTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  server.registerTool(
    'documents_send_tenant_message',
    {
      title: 'Send message to tenant',
      description:
        'Send a custom email and/or SMS message to a single tenant. Provide the tenant email and/or phone number.',
      inputSchema: {
        accessToken: accessTokenSchema,
        email: z.string().max(200).describe('Recipient email address'),
        phone: z.string().max(20).describe('Recipient phone number'),
        sendEmail: z.boolean().describe('Send via email'),
        sendSms: z.boolean().describe('Send via SMS'),
        subject: z.string().max(200).describe('Subject line for the email'),
        message: z.string().max(5000).describe('Message content'),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/documents/send-tenant-message',
          accessToken,
          body,
        }),
      ),
  );

  server.registerTool(
    'documents_bulk_send_tenant_message',
    {
      title: 'Bulk send message to tenants',
      description:
        'Send the same email and/or SMS message to multiple recipients (up to 200). Use tenants_list/tenants_get to look up tenant email and phone numbers first.',
      inputSchema: {
        accessToken: accessTokenSchema,
        recipients: z
          .array(
            z.object({
              email: z.string().max(200).optional(),
              phone: z.string().max(20).optional(),
            }),
          )
          .min(1)
          .max(200)
          .describe('Recipients — email required when sendEmail, phone when sendSms'),
        sendEmail: z.boolean().describe('Send via email'),
        sendSms: z.boolean().describe('Send via SMS'),
        subject: z.string().max(200).describe('Subject line for the email'),
        message: z.string().max(5000).describe('Message content'),
      },
    },
    async ({ accessToken, ...body }) =>
      toToolResult(
        await apiClient.request({
          method: 'POST',
          path: '/documents/send-tenant-message/bulk',
          accessToken,
          body,
        }),
      ),
  );

  const registerDocumentSend = (
    toolName: string,
    title: string,
    docKind: 'invoice' | 'receipt',
  ) => {
    server.registerTool(
      toolName,
      {
        title,
        description: `Send a single ${docKind} PDF to the tenant via email or SMS.`,
        inputSchema: {
          accessToken: accessTokenSchema,
          id: uuid(`${docKind} ID`),
          channel: deliveryChannel.describe('Delivery channel'),
          ...sendDocumentShape,
        },
      },
      async ({ accessToken, id, channel, ...body }) =>
        toToolResult(
          await apiClient.request({
            method: 'POST',
            path: `/documents/${docKind}s/${id}/pdf/${channel.toLowerCase()}`,
            accessToken,
            body,
          }),
        ),
    );
  };

  registerDocumentSend(
    'documents_send_invoice',
    'Send invoice document',
    'invoice',
  );
  registerDocumentSend(
    'documents_send_receipt',
    'Send receipt document',
    'receipt',
  );

  const registerBulkDocumentSend = (
    toolName: string,
    title: string,
    docKind: 'invoice' | 'receipt',
  ) => {
    server.registerTool(
      toolName,
      {
        title,
        description: `Queue bulk ${docKind} PDF delivery to tenants by email and/or SMS (up to 200 documents).`,
        inputSchema: {
          accessToken: accessTokenSchema,
          ...bulkSendDocumentsShape,
        },
      },
      async ({ accessToken, ...body }) =>
        toToolResult(
          await apiClient.request({
            method: 'POST',
            path: `/documents/${docKind}s/bulk-send`,
            accessToken,
            body,
          }),
        ),
    );
  };

  registerBulkDocumentSend(
    'documents_bulk_send_invoices',
    'Bulk send invoices',
    'invoice',
  );
  registerBulkDocumentSend(
    'documents_bulk_send_receipts',
    'Bulk send receipts',
    'receipt',
  );
}
