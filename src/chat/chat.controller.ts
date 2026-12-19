import { Body, Controller, Headers, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChatRequestDto } from './dto/chat-request.dto';
import { ChatService, type ChatResponse } from './chat.service';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * Runs the LLM + MCP tool loop for one user message and returns either a
   * text reply or a redirect the client should navigate to.
   *
   * The caller's JWT can come from `Authorization: Bearer <jwt>` (preferred)
   * or the body's `accessToken` field; it is forwarded to the Kodipoint API
   * for every tool call made during the loop.
   */
  @Post()
  @ApiOperation({ summary: 'Chat with the KodiPoint assistant' })
  async handle(
    @Body() body: ChatRequestDto,
    @Headers('authorization') authorization?: string,
  ): Promise<ChatResponse> {
    const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    return this.chatService.chat(
      body.message,
      body.history,
      bearer ?? body.accessToken,
    );
  }
}
