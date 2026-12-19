import { Controller, Post, Req, Res } from '@nestjs/common';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { McpServerFactory } from './mcp-server.factory';

/**
 * Stateless Streamable HTTP endpoint. A fresh server + transport pair is
 * created per request, which keeps the endpoint simple and horizontally
 * scalable at the cost of no session resumability.
 */
@Controller('mcp')
export class McpController {
  constructor(private readonly serverFactory: McpServerFactory) {}

  @Post()
  async handle(@Req() req: Request, @Res() res: Response): Promise<void> {
    const server = this.serverFactory.create();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }
}
