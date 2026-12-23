import type {
  McpServer,
  RegisteredTool,
  ToolCallback,
} from '@modelcontextprotocol/sdk/server/mcp.js';
import type {
  AnySchema,
  ZodRawShapeCompat,
} from '@modelcontextprotocol/sdk/server/zod-compat.js';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';

const readOnlyApi: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const readOnlyLocal: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const writeApi: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

const updateApi: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const destructiveIdempotentApi: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: true,
};

const destructiveNonIdempotentApi: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
};

const localWrite: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const localClear: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

const TOOL_ANNOTATIONS = {
  auth_login: writeApi,
  auth_select_organization: writeApi,
  auth_set_token: localWrite,
  auth_clear_token: localClear,
  auth_token_status: readOnlyLocal,

  users_get_me: readOnlyApi,
  users_update_me: updateApi,
  users_change_password: writeApi,

  organizations_create: writeApi,
  organizations_get_current: readOnlyApi,
  organizations_update_current: updateApi,
  organizations_get_permissions: readOnlyApi,
  organizations_list_members: readOnlyApi,
  organizations_add_member: writeApi,
  organizations_update_member_permissions: updateApi,
  organizations_update_member_status: destructiveIdempotentApi,
  organizations_remove_member: destructiveIdempotentApi,

  locations_list_countries: readOnlyApi,
  locations_create_country: writeApi,
  locations_update_country: updateApi,
  locations_delete_country: destructiveIdempotentApi,
  locations_list_cities: readOnlyApi,
  locations_create_city: writeApi,
  locations_update_city: updateApi,
  locations_delete_city: destructiveIdempotentApi,

  properties_list: readOnlyApi,
  properties_portfolio_occupancy: readOnlyApi,
  properties_get: readOnlyApi,
  properties_list_tenants: readOnlyApi,
  properties_create: writeApi,
  properties_update: updateApi,
  properties_delete: destructiveIdempotentApi,

  property_units_list: readOnlyApi,
  property_units_get: readOnlyApi,
  property_units_create: writeApi,
  property_units_update: updateApi,
  property_units_update_charge_rate: updateApi,
  property_units_delete: destructiveIdempotentApi,
  property_charges_list: readOnlyApi,
  property_charges_get: readOnlyApi,
  property_charges_create: writeApi,
  property_charges_update: updateApi,
  property_charges_delete: destructiveIdempotentApi,

  tenants_list: readOnlyApi,
  tenants_search: readOnlyApi,
  tenants_get: readOnlyApi,
  tenants_create: writeApi,
  tenants_update: updateApi,
  tenants_delete: destructiveIdempotentApi,
  tenants_list_documents: readOnlyApi,

  tenancies_list: readOnlyApi,
  tenancies_get: readOnlyApi,
  tenancies_assign: writeApi,
  tenancies_update_notes: updateApi,
  tenancies_unassign: destructiveIdempotentApi,

  invoices_preview: readOnlyApi,
  invoices_create: writeApi,
  invoices_list: readOnlyApi,
  invoices_get: readOnlyApi,
  invoices_update: updateApi,
  invoices_cancel: destructiveNonIdempotentApi,
  invoices_send: writeApi,

  payments_create: writeApi,
  payments_list: readOnlyApi,
  payments_get: readOnlyApi,
  payments_reverse: destructiveNonIdempotentApi,
  payments_allocate: writeApi,
  payment_allocations_list_by_payment: readOnlyApi,
  payment_allocations_list_by_invoice: readOnlyApi,

  receipts_list: readOnlyApi,
  receipts_get: readOnlyApi,
  receipts_list_by_payment: readOnlyApi,
  receipts_create_for_payment: writeApi,

  documents_send_tenant_message: writeApi,
  documents_bulk_send_tenant_message: writeApi,
  documents_send_invoice: writeApi,
  documents_send_receipt: writeApi,
  documents_bulk_send_invoices: writeApi,
  documents_bulk_send_receipts: writeApi,

  reports_property_income: readOnlyApi,
  reports_property_invoices: readOnlyApi,
  reports_tenant_invoices: readOnlyApi,
  reports_all_properties_income: readOnlyApi,
  reports_total_rent_owed: readOnlyApi,
  reports_invoice_summary: readOnlyApi,
  reports_invoices: readOnlyApi,
  reports_projected_rent: readOnlyApi,
} satisfies Record<string, ToolAnnotations>;

export function annotationsForTool(name: string): ToolAnnotations {
  const annotations = TOOL_ANNOTATIONS[
    name as keyof typeof TOOL_ANNOTATIONS
  ] as ToolAnnotations | undefined;
  if (!annotations) {
    throw new Error(`Missing MCP tool annotations for ${name}`);
  }
  return annotations;
}

type ToolConfig<
  OutputArgs extends ZodRawShapeCompat | AnySchema,
  InputArgs extends undefined | ZodRawShapeCompat | AnySchema,
> = {
  title?: string;
  description?: string;
  inputSchema?: InputArgs;
  outputSchema?: OutputArgs;
  annotations?: ToolAnnotations;
  _meta?: Record<string, unknown>;
};

function registerAnnotatedTool<
  OutputArgs extends ZodRawShapeCompat | AnySchema,
  InputArgs extends undefined | ZodRawShapeCompat | AnySchema = undefined,
>(
  server: McpServer,
  name: string,
  config: ToolConfig<OutputArgs, InputArgs>,
  callback: ToolCallback<InputArgs>,
): RegisteredTool {
  return server.registerTool(
    name,
    { ...config, annotations: annotationsForTool(name) },
    callback,
  );
}

export function withToolAnnotations(server: McpServer): McpServer {
  const registerTool: McpServer['registerTool'] = <
    OutputArgs extends ZodRawShapeCompat | AnySchema,
    InputArgs extends undefined | ZodRawShapeCompat | AnySchema = undefined,
  >(
    name: string,
    config: ToolConfig<OutputArgs, InputArgs>,
    callback: ToolCallback<InputArgs>,
  ) => registerAnnotatedTool(server, name, config, callback);

  return new Proxy(server, {
    get(target, property) {
      if (property === 'registerTool') {
        return registerTool;
      }

      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}
