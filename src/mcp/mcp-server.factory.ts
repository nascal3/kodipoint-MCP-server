import { Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ApiClientService } from '@/api-client/api-client.service';
import { TokenStore } from '@/api-client/token-context';
import { registerAuthTools } from './tools/auth.tools';
import { registerDocumentTools } from './tools/documents.tools';
import { registerInvoiceTools } from './tools/invoices.tools';
import { registerLocationTools } from './tools/locations.tools';
import { registerOrganizationTools } from './tools/organizations.tools';
import { registerPaymentTools } from './tools/payments.tools';
import { registerPropertyTools } from './tools/properties.tools';
import { registerPropertyStructureTools } from './tools/property-structure.tools';
import { registerReceiptTools } from './tools/receipts.tools';
import { registerReportTools } from './tools/reports.tools';
import { registerTenancyTools } from './tools/tenancies.tools';
import { registerTenantTools } from './tools/tenants.tools';
import { registerUserTools } from './tools/users.tools';
import { withToolAnnotations } from './tool-annotations';

export const SERVER_NAME = 'kodipoint-mcp-server';
export const SERVER_VERSION = '0.0.1';

@Injectable()
export class McpServerFactory {
  constructor(
    private readonly apiClient: ApiClientService,
    private readonly tokenStore: TokenStore,
  ) {}

  create(): McpServer {
    const mcpServer = new McpServer({
      name: SERVER_NAME,
      version: SERVER_VERSION,
    });
    const server = withToolAnnotations(mcpServer);

    registerAuthTools(server, this.apiClient, this.tokenStore);
    registerUserTools(server, this.apiClient);
    registerOrganizationTools(server, this.apiClient);
    registerLocationTools(server, this.apiClient);
    registerPropertyTools(server, this.apiClient);
    registerPropertyStructureTools(server, this.apiClient);
    registerTenantTools(server, this.apiClient);
    registerTenancyTools(server, this.apiClient);
    registerInvoiceTools(server, this.apiClient);
    registerPaymentTools(server, this.apiClient);
    registerReceiptTools(server, this.apiClient);
    registerDocumentTools(server, this.apiClient);
    registerReportTools(server, this.apiClient);

    return mcpServer;
  }
}
