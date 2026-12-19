import { Controller, Post, Req, Res } from '@nestjs/common';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { tokenStorage } from '../api-client/token-context';
import { McpServerFactory } from './mcp-server.factory';

/**
 * Stateless Streamable HTTP endpoint. A fresh server + transport pair is
 * created per request, which keeps the endpoint simple and horizontally
 * scalable at the cost of no session resumability.
 *
 * If the client sends `Authorization: Bearer <jwt>`, the token is bound to
 * the request's async context so every tool call proxied during that
 * request carries it to the Kodipoint API.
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

    const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

    await server.connect(transport);
    await tokenStorage.run(bearer, () =>
      transport.handleRequest(req, res, req.body),
    );
  }
}
