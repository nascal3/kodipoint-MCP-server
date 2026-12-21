import { Logger } from '@nestjs/common';
import type {
  GenerateInput,
  GenerateOutput,
  LLMProvider,
  ToolCall,
  TranscriptEntry,
} from './llm.types';

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
/** Gemini function names must match this or the API rejects the request. */
const GEMINI_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_.-]{0,63}$/;
/**
 * JSON Schema keys Gemini's Schema type understands (OpenAPI subset).
 * anything else (additionalProperties, $schema, defaults, ...) is dropped.
 */
const SCHEMA_KEYS = new Set([
  'type',
  'description',
  'nullable',
  'format',
  'enum',
  'items',
  'properties',
  'required',
  'anyOf',
]);
/** Keys whose values are arrays of subschemas. */
const SUBSCHEMA_ARRAY_KEYS = new Set(['items', 'anyOf']);

interface GeminiPart {
  text?: string;
  thoughtSignature?: string;
  functionCall?: {
    name: string;
    args: Record<string, unknown>;
    id?: string;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

/**
 * Google Gemini provider using the plain generateContent REST API — no SDK
 * dependency. Function calling is implemented by translating the
 * provider-neutral transcript into Gemini `contents` on every call.
 */
export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini';
  private readonly logger = new Logger(GeminiProvider.name);

  /**
   * @param models Ordered model candidates — if the API reports a model as
   *   unknown/retired, the next one is tried automatically.
   */
  constructor(
    private readonly apiKey: string,
    private readonly models: string[],
    private readonly baseUrl = DEFAULT_BASE_URL,
  ) {}

  async generate(input: GenerateInput): Promise<GenerateOutput> {
    const tools = input.tools.filter((t) => {
      if (GEMINI_NAME_RE.test(t.name)) return true;
      this.logger.warn(`Skipping tool "${t.name}": invalid Gemini name`);
      return false;
    });

    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: input.system }] },
      contents: toGeminiContents(input.transcript),
      generationConfig: { temperature: 0.2 },
    };
    if (tools.length > 0) {
      body.tools = [
        {
          functionDeclarations: tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: toGeminiSchema(t.parameters, true),
          })),
        },
      ];
    }

    let lastError: unknown;
    for (const model of this.models) {
      try {
        return await this.generateWithModel(model, body);
      } catch (error) {
        if (!isModelUnavailableError(error) || this.isLast(model)) {
          throw error;
        }
        this.logger.warn(
          `Gemini model "${model}" unavailable, falling back to next candidate`,
        );
        lastError = error;
      }
    }
    throw lastError;
  }

  private isLast(model: string): boolean {
    return model === this.models[this.models.length - 1];
  }

  private async generateWithModel(
    model: string,
    body: Record<string, unknown>,
  ): Promise<GenerateOutput> {
    const url = `${this.baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new HttpError(response.status, detail);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: GeminiPart[] };
        finishReason?: string;
      }>;
      promptFeedback?: { blockReason?: string };
    };

    if (data.promptFeedback?.blockReason) {
      throw new Error(`Gemini blocked the prompt: ${data.promptFeedback.blockReason}`);
    }

    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .map((p) => p.text ?? '')
      .join('')
      .trim();
    const calls: ToolCall[] = parts
      .filter((p) => p.functionCall)
      .map((p) => {
        const call = p.functionCall!;
        const thoughtSignature = extractThoughtSignature(p);
        return {
          name: call.name,
          arguments: call.args ?? {},
          ...(call.id ? { id: call.id } : {}),
          ...(thoughtSignature ? { thoughtSignature } : {}),
        };
      });

    return { text, calls };
  }
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(`Gemini API ${status}: ${extractErrorMessage(detail)}`);
  }
}

/** Pull `error.message` out of a JSON error body; fall back to raw text. */
function extractErrorMessage(detail: string): string {
  try {
    const message = (JSON.parse(detail) as { error?: { message?: unknown } })
      ?.error?.message;
    if (typeof message === 'string' && message) return message;
  } catch {
    // not JSON — use the raw body
  }
  return detail.slice(0, 500);
}

/** True when the failure means "this model name doesn't work" (retired, renamed, bad region). */
function isModelUnavailableError(error: unknown): boolean {
  if (error instanceof HttpError) {
    if (error.status === 404) return true;
    return /not\s*found|does not exist|no longer available|is not supported|INVALID_ARGUMENT.*model/i.test(
      error.message,
    );
  }
  return false;
}

function extractThoughtSignature(part: GeminiPart): string | undefined {
  const raw = part as GeminiPart & {
    thought_signature?: unknown;
    functionCall?: GeminiPart['functionCall'] & {
      thoughtSignature?: unknown;
      thought_signature?: unknown;
    };
  };
  for (const value of [
    raw.thoughtSignature,
    raw.thought_signature,
    raw.functionCall?.thoughtSignature,
    raw.functionCall?.thought_signature,
  ]) {
    if (typeof value === 'string' && value) return value;
  }
  return undefined;
}

function toGeminiContents(transcript: TranscriptEntry[]): GeminiContent[] {
  const contents: GeminiContent[] = [];

  for (const entry of transcript) {
    if (entry.type === 'user') {
      contents.push({ role: 'user', parts: [{ text: entry.text }] });
    } else if (entry.type === 'assistant') {
      const parts: GeminiPart[] = [];
      if (entry.text) parts.push({ text: entry.text });
      for (const call of entry.calls) {
        const functionCall: NonNullable<GeminiPart['functionCall']> = {
          name: call.name,
          args: call.arguments,
          ...(call.id ? { id: call.id } : {}),
        };
        parts.push({
          functionCall,
          ...(call.thoughtSignature
            ? { thoughtSignature: call.thoughtSignature }
            : {}),
        });
      }
      if (parts.length > 0) contents.push({ role: 'model', parts });
    } else {
      // Consecutive tool results are merged into a single user turn, which is
      // what Gemini expects for parallel function responses.
      const part: GeminiPart = {
        functionResponse: {
          name: entry.name,
          response: { result: entry.result },
        },
      };
      const last = contents[contents.length - 1];
      if (
        last?.role === 'user' &&
        last.parts.every((p) => p.functionResponse)
      ) {
        last.parts.push(part);
      } else {
        contents.push({ role: 'user', parts: [part] });
      }
    }
  }

  return contents;
}

/** Strip JSON Schema keys Gemini doesn't understand (additionalProperties, $schema, ...). */
function toGeminiSchema(
  schema: unknown,
  isRoot = false,
): Record<string, unknown> {
  if (typeof schema !== 'object' || schema === null) {
    return isRoot ? { type: 'object' } : {};
  }
  const src = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(src)) {
    if (!SCHEMA_KEYS.has(key)) continue;
    if (key === 'properties' && typeof value === 'object' && value !== null) {
      out[key] = Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([k, v]) => [
          k,
          toGeminiSchema(v),
        ]),
      );
    } else if (SUBSCHEMA_ARRAY_KEYS.has(key) && Array.isArray(value)) {
      out[key] = value.map((v) => toGeminiSchema(v));
    } else if (key === 'items') {
      out[key] = toGeminiSchema(value);
    } else {
      out[key] = value;
    }
  }

  normalizeGeminiType(out);

  if (isRoot && !out.type) out.type = 'object';
  return out;
}

/**
 * JSON Schema allows `type` to be an array (e.g. ["string", "null"]), but
 * Gemini's Schema.type is a single enum value. Nullable unions become
 * `nullable: true`; multi-type unions become `anyOf`.
 */
function normalizeGeminiType(schema: Record<string, unknown>): void {
  const type = schema.type;
  if (!Array.isArray(type)) return;

  const types = type.filter((t): t is string => typeof t === 'string');
  const nullable = types.includes('null') || schema.nullable === true;
  const concreteTypes = types.filter((t) => t !== 'null');

  delete schema.type;
  if (concreteTypes.length === 1) {
    schema.type = concreteTypes[0];
  } else if (concreteTypes.length > 1 && !schema.anyOf) {
    schema.anyOf = concreteTypes.map((t) => ({ type: t }));
  }
  if (nullable) schema.nullable = true;
}
