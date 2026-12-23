import { describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import type { ApiClientService } from '@/api-client/api-client.service';
import { TokenStore } from '@/api-client/token-context';
import { McpServerFactory } from './mcp-server.factory';

const HINTS = [
  'readOnlyHint',
  'destructiveHint',
  'idempotentHint',
  'openWorldHint',
] as const;

const TOOL_NAMES = [
  'auth_clear_token',
  'auth_login',
  'auth_select_organization',
  'auth_set_token',
  'auth_token_status',
  'documents_bulk_send_invoices',
  'documents_bulk_send_receipts',
  'documents_bulk_send_tenant_message',
  'documents_send_invoice',
  'documents_send_receipt',
  'documents_send_tenant_message',
  'invoices_cancel',
  'invoices_create',
  'invoices_get',
  'invoices_list',
  'invoices_preview',
  'invoices_send',
  'invoices_update',
  'locations_create_city',
  'locations_create_country',
  'locations_delete_city',
  'locations_delete_country',
  'locations_list_cities',
  'locations_list_countries',
  'locations_update_city',
  'locations_update_country',
  'organizations_add_member',
  'organizations_create',
  'organizations_get_current',
  'organizations_get_permissions',
  'organizations_list_members',
  'organizations_remove_member',
  'organizations_update_current',
  'organizations_update_member_permissions',
  'organizations_update_member_status',
  'payment_allocations_list_by_invoice',
  'payment_allocations_list_by_payment',
  'payments_allocate',
  'payments_create',
  'payments_get',
  'payments_list',
  'payments_reverse',
  'properties_create',
  'properties_delete',
  'properties_get',
  'properties_list',
  'properties_list_tenants',
  'properties_portfolio_occupancy',
  'properties_update',
  'property_charges_create',
  'property_charges_delete',
  'property_charges_get',
  'property_charges_list',
  'property_charges_update',
  'property_units_create',
  'property_units_delete',
  'property_units_get',
  'property_units_list',
  'property_units_update',
  'property_units_update_charge_rate',
  'receipts_create_for_payment',
  'receipts_get',
  'receipts_list',
  'receipts_list_by_payment',
  'reports_all_properties_income',
  'reports_invoice_summary',
  'reports_invoices',
  'reports_projected_rent',
  'reports_property_income',
  'reports_property_invoices',
  'reports_tenant_invoices',
  'reports_total_rent_owed',
  'tenancies_assign',
  'tenancies_get',
  'tenancies_list',
  'tenancies_unassign',
  'tenancies_update_notes',
  'tenants_create',
  'tenants_delete',
  'tenants_get',
  'tenants_list',
  'tenants_list_documents',
  'tenants_search',
  'tenants_update',
  'users_change_password',
  'users_get_me',
  'users_update_me',
] as const;

type RegisteredTool = {
  annotations?: ToolAnnotations;
  handler?: unknown;
};

function registeredTools(): Record<string, RegisteredTool> {
  const apiClient = { request: vi.fn() } as unknown as ApiClientService;
  const server = new McpServerFactory(apiClient, new TokenStore()).create();
  return (
    server as unknown as { _registeredTools: Record<string, RegisteredTool> }
  )._registeredTools;
}

describe('MCP tool registry coverage', () => {
  it('registers exactly the expected set of tools', () => {
    const tools = registeredTools();
    expect(Object.keys(tools).sort()).toEqual([...TOOL_NAMES].sort());
  });

  it.each(TOOL_NAMES)('%s is registered with a handler', (name) => {
    const tool = registeredTools()[name];
    expect(tool, `${name} should be registered`).toBeDefined();
    expect(typeof tool.handler).toBe('function');
  });

  it.each(TOOL_NAMES)(
    '%s declares all four boolean behavior hints',
    (name) => {
      const annotations = registeredTools()[name]?.annotations;
      expect(annotations, `${name} should have annotations`).toBeDefined();
      for (const hint of HINTS) {
        expect(typeof annotations?.[hint], `${name}.${hint}`).toBe('boolean');
      }
    },
  );

  it('emits boolean hints for every tool over the MCP protocol', async () => {
    const apiClient = { request: vi.fn() } as unknown as ApiClientService;
    const server = new McpServerFactory(apiClient, new TokenStore()).create();
    const client = new Client({ name: 'test-client', version: '0.0.1' });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    try {
      const { tools } = await client.listTools();
      const byName = new Map(tools.map((t) => [t.name, t]));
      expect(tools).toHaveLength(TOOL_NAMES.length);
      for (const name of TOOL_NAMES) {
        const annotations = byName.get(name)?.annotations;
        expect(annotations, `${name} missing from tools/list`).toBeDefined();
        for (const hint of HINTS) {
          expect(typeof annotations?.[hint], `${name}.${hint}`).toBe('boolean');
        }
      }
    } finally {
      await client.close();
      await server.close();
    }
  });
});
