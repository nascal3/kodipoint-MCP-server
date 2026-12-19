import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import type { ChatHistoryMessage } from '../chat.service';

export class ChatHistoryMessageDto implements ChatHistoryMessage {
  @IsIn(['user', 'model', 'assistant'])
  role!: ChatHistoryMessage['role'];

  @IsString()
  @IsNotEmpty()
  content!: string;
}

export class ChatRequestDto {
  @IsString()
  @IsNotEmpty()
  message!: string;

  /** Prior turns for conversational context (oldest first) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ChatHistoryMessageDto)
  history?: ChatHistoryMessageDto[];

  /** Optional JWT forwarded to the Kodipoint API for tool calls */
  @IsOptional()
  @IsString()
  accessToken?: string;
}
