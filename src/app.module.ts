import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { ChatModule } from './chat/chat.module';
import { McpModule } from './mcp/mcp.module';

@Module({
  imports: [ConfigModule, McpModule, ChatModule],
})
export class AppModule {}
