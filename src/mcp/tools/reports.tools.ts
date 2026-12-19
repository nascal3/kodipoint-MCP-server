import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClientService } from '../../api-client/api-client.service';
import { toToolResult } from '../tool-result';
import { accessTokenSchema, paginationShape, uuid } from './common';

const dateRange = {
  fromDate: z.string().optional().describe('Start date (ISO date)'),
  toDate: z.string().optional().describe('End date (ISO date)'),
};

async function report(
  apiClient: ApiClientService,
  path: string,
  accessToken: string | undefined,
  query: Record<string, unknown>,
) {
  return toToolResult(
    await apiClient.request({
      method: 'GET',
      path: `/reports/${path}`,
      accessToken,
      query: query as Record<string, string | number | boolean | string[] | undefined>,
    }),
  );
}

export function registerReportTools(
  server: McpServer,
  apiClient: ApiClientService,
): void {
  const defs: Array<{
    name: string;
    title: string;
    description: string;
    path: string;
    shape: Record<string, z.ZodTypeAny>;
  }> = [
    {
      name: 'reports_property_income',
      title: 'Property income report',
      description: 'Income report for a single property over a date range.',
      path: 'property-income',
      shape: {
        propertyId: uuid('Property ID'),
        fromDate: z.string(),
        toDate: z.string(),
      },
    },
    {
      name: 'reports_property_invoices',
      title: 'Property invoices report',
      description: 'Invoice report for a single property.',
      path: 'property-invoices',
      shape: { propertyId: uuid('Property ID') },
    },
    {
      name: 'reports_tenant_invoices',
      title: 'Tenant invoices report',
      description: 'Invoice report for a single tenant.',
      path: 'tenant-invoices',
      shape: { tenantId: uuid('Tenant ID') },
    },
    {
      name: 'reports_all_properties_income',
      title: 'All properties income report',
      description: 'Income report across all properties.',
      path: 'all-properties-income',
      shape: { ...dateRange, ...paginationShape },
    },
    {
      name: 'reports_total_rent_owed',
      title: 'Total rent owed report',
      description: 'Outstanding rent across properties over a date range.',
      path: 'total-rent-owed',
      shape: { fromDate: z.string(), toDate: z.string() },
    },
    {
      name: 'reports_invoice_summary',
      title: 'Invoice summary report',
      description: 'Summary of invoices, optionally filtered by date range.',
      path: 'invoice-summary',
      shape: { ...dateRange, ...paginationShape },
    },
    {
      name: 'reports_invoices',
      title: 'Invoice table report',
      description:
        'Tabular invoice report with status/search/date filters.',
      path: 'invoices',
      shape: {
        ...dateRange,
        status: z
          .enum([
            'DRAFT',
            'ISSUED',
            'PARTIALLY_PAID',
            'PAID',
            'OVERDUE',
            'CANCELLED',
          ])
          .optional(),
        search: z
          .string()
          .optional()
          .describe('Filter by tenant name or invoice number'),
        ...paginationShape,
      },
    },
    {
      name: 'reports_projected_rent',
      title: 'Projected rent report',
      description: 'Projected rent, optionally scoped to one property.',
      path: 'projected-rent',
      shape: { propertyId: uuid('Property ID').optional() },
    },
  ];

  for (const def of defs) {
    server.registerTool(
      def.name,
      {
        title: def.title,
        description: def.description,
        inputSchema: { accessToken: accessTokenSchema, ...def.shape },
      },
      async ({ accessToken, ...query }) =>
        report(apiClient, def.path, accessToken, query),
    );
  }
}
