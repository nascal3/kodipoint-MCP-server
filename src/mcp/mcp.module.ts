import { Module } from '@nestjs/common';
import { ApiClientService } from '../api-client/api-client.service';
import { McpController } from './mcp.controller';
import { McpServerFactory } from './mcp-server.factory';
import { McpService } from './mcp.service';

@Module({
  controllers: [McpController],
  providers: [ApiClientService, McpServerFactory, McpService],
})
export class McpModule {}
