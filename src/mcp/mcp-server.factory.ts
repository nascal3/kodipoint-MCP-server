import { Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ApiClientService } from '../api-client/api-client.service';
import { registerAuthTools } from './tools/auth.tools';
import { registerPropertyTools } from './tools/properties.tools';

export const SERVER_NAME = 'kodipoint-mcp-server';
export const SERVER_VERSION = '0.0.1';

@Injectable()
export class McpServerFactory {
  constructor(private readonly apiClient: ApiClientService) {}

  create(): McpServer {
    const server = new McpServer({
      name: SERVER_NAME,
      version: SERVER_VERSION,
    });

    registerAuthTools(server, this.apiClient);
    registerPropertyTools(server, this.apiClient);

    return server;
  }
}
