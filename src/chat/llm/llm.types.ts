/** Provider-neutral types for the /chat orchestration loop. */

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
  /** Provider-assigned call ID, echoed back verbatim when supported. */
  id?: string;
  /** Opaque provider reasoning signature required on follow-up turns. */
  thoughtSignature?: string;
}

/** A tool the LLM may call — declaration only, execution happens elsewhere. */
export interface ToolDeclaration {
  name: string;
  description?: string;
  /** JSON Schema for the tool input */
  parameters: Record<string, unknown>;
}

/**
 * Provider-neutral transcript entry. The chat service appends one entry per
 * turn; providers translate the whole transcript into their own format on
 * every generate call, which keeps providers stateless and simple.
 */
export type TranscriptEntry =
  | { type: 'user'; text: string }
  | { type: 'assistant'; text: string; calls: ToolCall[] }
  | { type: 'tool'; name: string; result: string };

export interface GenerateInput {
  system: string;
  transcript: TranscriptEntry[];
  tools: ToolDeclaration[];
}

export interface GenerateOutput {
  /** Plain-text reply, empty when the model only requested tool calls */
  text: string;
  /** Function/tool calls the model wants executed */
  calls: ToolCall[];
}

export interface LLMProvider {
  readonly name: string;
  generate(input: GenerateInput): Promise<GenerateOutput>;
}
