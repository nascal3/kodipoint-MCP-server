import { Inject, Injectable, Logger } from '@nestjs/common';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { APP_CONFIG, type AppConfig } from '@/config/configuration';
import { tokenStorage } from '@/api-client/token-context';
import { McpServerFactory } from '@/mcp/mcp-server.factory';
import { isUnauthorizedResult } from '@/mcp/tool-result';
import { GeminiProvider } from './llm/gemini.provider';
import type {
  LLMProvider,
  ToolCall,
  ToolDeclaration,
  TranscriptEntry,
} from './llm/llm.types';

export interface ChatHistoryMessage {
  role: 'user' | 'model' | 'assistant';
  content: string;
}

export type ChatResponse =
  | { type: 'text'; message: string }
  | { type: 'redirect'; url: string; message: string };

/** Virtual tool (not an MCP tool) the model calls to send the user to a page. */
const REDIRECT_TOOL = 'navigate_to_page';
const MAX_TOOL_ITERATIONS = 8;

const SYSTEM_PROMPT = `You are the KodiPoint assistant, embedded in the KodiPoint property management web app. You help users find and manage properties, tenants, tenancies, invoices, payments, receipts and reports by calling the available tools.

Rules:
- Use the tools to look up real data before answering questions about the user's portfolio. Never invent IDs, amounts or names.
- To determine the user's role, call "users_get_me" and read the role field: "administrator" means they own the organization and can manage members and settings; "member" means limited permissions.
- Tool results may be large — summarize them for the user.
- When the user asks to open, view, show, browse or filter a page (e.g. "open the invoices page filtered to tenant Mel Gibson", "show me unpaid invoices"), you MUST call "${REDIRECT_TOOL}" — never just describe the action in text. If you need an exact ID or name first, call the relevant search/list tools, then call "${REDIRECT_TOOL}".
- Use only these exact routes and query params — do not invent other paths:
  - /dashboard
  - /properties?search=<text>            (matches property name/location)
  - /tenants?search=<text>               (matches tenant name)
  - /invoice?search=<text>&status=<STATUS>   (STATUS is one of: DRAFT, ISSUED, PAID, PARTIALLY_PAID, OVERDUE, CANCELLED; omit status for all)
  - /receipts?search=<text>
  - /settings?tab=<profile|agency|members|notifications>
- For simple questions or actions that don't map to a page, just answer with text.`;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly llm?: LLMProvider;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    private readonly serverFactory: McpServerFactory,
  ) {
    if (config.llmApiKey) {
      this.llm = new GeminiProvider(
        config.llmApiKey,
        config.llmModels,
        config.llmBaseUrl,
      );
    } else {
      this.logger.warn(
        'No LLM API key configured (e.g. GEMINI_API_KEY) — POST /chat will return a text notice',
      );
    }
  }

  async chat(
    message: string,
    history: ChatHistoryMessage[] = [],
    accessToken?: string,
  ): Promise<ChatResponse> {
    if (!this.llm) {
      return {
        type: 'text',
        message:
          'The assistant is not configured. Set an LLM API key such as GEMINI_API_KEY in the server environment and restart.',
      };
    }

    // The whole loop runs inside the request's token context so every MCP
    // tool call proxied to the Kodipoint API carries the caller's JWT.
    return tokenStorage.run(accessToken, () => this.runLoop(message, history));
  }

  private async runLoop(
    message: string,
    history: ChatHistoryMessage[],
  ): Promise<ChatResponse> {
    // Connect an in-process MCP client to a fresh server instance.
    const server = this.serverFactory.create();
    const client = new Client({
      name: 'kodipoint-chat',
      version: '0.0.1',
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    try {
      await Promise.all([
        server.connect(serverTransport),
        client.connect(clientTransport),
      ]);

      const { tools } = await client.listTools();
      const declarations: ToolDeclaration[] = tools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: (t.inputSchema ?? { type: 'object' }) as Record<
          string,
          unknown
        >,
      }));
      declarations.push({
        name: REDIRECT_TOOL,
        description:
          'Navigate the user to a page in the web app. Use this when the user wants to view a filtered list or open a section — provide an app-relative URL (e.g. "/properties?search=...") and a short message describing what they will see.',
        parameters: {
          type: 'object',
          properties: {
            url: {
              type: 'string',
              description:
                'App-relative URL with optional query params, e.g. "/properties?search=2br"',
            },
            message: {
              type: 'string',
              description: 'Short user-facing summary shown with the redirect',
            },
          },
          required: ['url', 'message'],
        },
      });

      const transcript: TranscriptEntry[] = history.map((h) => ({
        type: h.role === 'user' ? 'user' : 'assistant',
        text: h.content,
        calls: [],
      }));
      transcript.push({ type: 'user', text: message });

      for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
        const output = await this.llm!.generate({
          system: SYSTEM_PROMPT,
          transcript,
          tools: declarations,
        });

        if (output.calls.length === 0) {
          return {
            type: 'text',
            message: output.text || '…',
          };
        }

        transcript.push({
          type: 'assistant',
          text: output.text,
          calls: output.calls,
        });

        for (const call of output.calls) {
          if (call.name === REDIRECT_TOOL) {
            const url =
              typeof call.arguments.url === 'string' ? call.arguments.url : '';
            const msg =
              typeof call.arguments.message === 'string'
                ? call.arguments.message
                : output.text;
            return {
              type: 'redirect',
              url: toAppUrl(url),
              message: msg || 'Here are your results.',
            };
          }

          const result = await this.callTool(client, call);
          if (result.unauthorized) {
            return {
              type: 'redirect',
              url: '/login',
              message:
                'Your session has expired. Please log in again to continue.',
            };
          }
          transcript.push({
            type: 'tool',
            name: call.name,
            result: result.text,
          });
        }
      }

      return {
        type: 'text',
        message:
          'I could not complete that request — too many tool calls. Try narrowing your request.',
      };
    } catch (error) {
      this.logger.error('Chat orchestration failed', error);
      return {
        type: 'text',
        message: `Sorry, something went wrong: ${
          error instanceof Error ? error.message : String(error)
        }`,
      };
    } finally {
      await client.close().catch(() => {});
      await server.close().catch(() => {});
    }
  }

  private async callTool(
    client: Client,
    call: ToolCall,
  ): Promise<{ text: string; unauthorized: boolean }> {
    try {
      const result = await client.callTool({
        name: call.name,
        arguments: call.arguments,
      });
      const parts = (result.content ?? []) as Array<{
        type: string;
        text?: string;
      }>;
      const text = parts
        .map((p) => (p.type === 'text' ? (p.text ?? '') : JSON.stringify(p)))
        .join('\n');
      return {
        text: result.isError ? `ERROR: ${text}` : text || '{}',
        unauthorized: result.isError === true && isUnauthorizedResult(text),
      };
    } catch (error) {
      return {
        text: `ERROR: tool call failed — ${
          error instanceof Error ? error.message : String(error)
        }`,
        unauthorized: false,
      };
    }
  }
}

/** Force the redirect target to be an app-relative path. */
function toAppUrl(url: string): string {
  if (!url) return '/';
  try {
    const parsed = new URL(url, 'http://app.local');
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return url.startsWith('/') ? url : `/${url}`;
  }
}
