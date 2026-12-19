import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { APP_CONFIG, type AppConfig } from './config/configuration';
import { StderrLogger } from './common/stderr.logger';

async function bootstrap() {
  const bootstrapLogger = new Logger('Bootstrap');

  // Create with a silent logger first; the real logger is installed once we
  // know which transport is in use.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: false,
  });

  const config = app.get<AppConfig>(APP_CONFIG);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  if (config.transport === 'stdio') {
    // stdout carries the MCP JSON-RPC stream — all logs go to stderr.
    app.useLogger(new StderrLogger());
    await app.init(); // triggers McpService.onModuleInit -> stdio connect
    process.stderr.write('kodipoint-mcp-server running on stdio\n');
    await new Promise(() => {});
    return;
  }

  app.useLogger(['error', 'warn', 'log']);
  app.enableCors();
  await app.listen(config.httpPort);
  bootstrapLogger.log(
    `MCP HTTP endpoint listening on http://localhost:${config.httpPort}/mcp`,
  );
}

void bootstrap();
