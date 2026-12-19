export const APP_CONFIG = 'APP_CONFIG';

export interface AppConfig {
  /** Base URL of the Kodipoint REST API, including version prefix */
  apiBaseUrl: string;
  /** MCP transport: 'stdio' for local clients, 'http' for remote clients */
  transport: 'stdio' | 'http';
  /** Port used when transport is 'http' */
  httpPort: number;
  /** Fallback bearer token for tool calls that don't pass accessToken */
  defaultAccessToken?: string;
  /** LLM provider used by POST /chat ('gemini' — more may be added) */
  llmProvider: string;
  /** API key for the configured LLM provider */
  llmApiKey?: string;
  /** Ordered LLM model candidates — providers fall back to the next on failure */
  llmModels: string[];
  /** Optional base URL override for the LLM provider */
  llmBaseUrl?: string;
}

export function loadConfig(): AppConfig {
  // Load .env if present (no-op when the file doesn't exist or vars are
  // already set in the real environment).
  try {
    process.loadEnvFile('.env');
  } catch {
    // .env is optional
  }

  const transport = process.env.MCP_TRANSPORT === 'http' ? 'http' : 'stdio';
  const llmProvider = (process.env.LLM_PROVIDER ?? 'gemini').toLowerCase();

  return {
    apiBaseUrl: process.env.KODIPOINT_API_URL ?? 'http://localhost:3000/api/v1',
    transport,
    httpPort: Number(process.env.MCP_HTTP_PORT ?? 3100),
    defaultAccessToken: process.env.KODIPOINT_ACCESS_TOKEN,
    llmProvider,
    llmApiKey:
      llmProvider === 'gemini'
        ? process.env.GEMINI_API_KEY
        : process.env.LLM_API_KEY,
    llmModels: parseModelList(
      llmProvider === 'gemini' ? process.env.GEMINI_MODEL : process.env.LLM_MODEL,
      llmProvider === 'gemini' ? 'gemini-3.5-flash-lite' : '',
    ),
    llmBaseUrl:
      llmProvider === 'gemini'
        ? process.env.GEMINI_BASE_URL
        : process.env.LLM_BASE_URL,
  };
}

/** "a, b ,c" -> ['a','b','c']; falls back to `fallback` when empty. */
function parseModelList(value: string | undefined, fallback: string): string[] {
  const models = (value ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return models.length > 0 ? models : fallback ? [fallback] : [];
}
