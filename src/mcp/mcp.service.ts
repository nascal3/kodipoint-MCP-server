import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { APP_CONFIG, type AppConfig } from '../config/configuration';
import { TokenStore } from '../api-client/token-context';
import { McpServerFactory } from './mcp-server.factory';

@Injectable()
export class McpService implements OnModuleInit {
  private readonly logger = new Logger(McpService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly serverFactory: McpServerFactory,
    private readonly tokenStore: TokenStore,
  ) {}

  async onModuleInit(): Promise<void> {
    // Seed the session token from env so stdio clients don't have to call
    // auth_set_token when KODIPOINT_ACCESS_TOKEN is configured.
    if (this.config.defaultAccessToken) {
      this.tokenStore.set(this.config.defaultAccessToken);
    }
    if (this.config.transport !== 'stdio') {
      this.logger.log(
        `MCP_TRANSPORT=${this.config.transport} — stdio transport disabled`,
      );
      return;
    }

    const server = this.serverFactory.create();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    this.logger.log('MCP server listening on stdio');
  }
}
