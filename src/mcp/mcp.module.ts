import { Module } from '@nestjs/common';
import { ApiClientService } from '@/api-client/api-client.service';
import { TokenStore } from '@/api-client/token-context';
import { McpController } from './mcp.controller';
import { McpServerFactory } from './mcp-server.factory';
import { McpService } from './mcp.service';

@Module({
  controllers: [McpController],
  providers: [ApiClientService, TokenStore, McpServerFactory, McpService],
  exports: [McpServerFactory],
})
export class McpModule {}
