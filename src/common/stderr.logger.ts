import { ConsoleLogger } from '@nestjs/common';

/**
 * Nest logger that writes every level to stderr. Required for stdio MCP
 * transport, where stdout is reserved for JSON-RPC messages.
 */
export class StderrLogger extends ConsoleLogger {
  protected override printMessages(
    messages: unknown[],
    context = '',
    logLevel: 'log' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal' = 'log',
    writeStreamType: 'stdout' | 'stderr' = 'stdout',
  ) {
    super.printMessages(messages, context, logLevel, 'stderr');
  }
}
