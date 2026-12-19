import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { APP_CONFIG, type AppConfig } from '../config/configuration';
import { McpServerFactory } from './mcp-server.factory';

@Injectable()
export class McpService implements OnModuleInit {
  private readonly logger = new Logger(McpService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly serverFactory: McpServerFactory,
  ) {}

  async onModuleInit(): Promise<void> {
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
