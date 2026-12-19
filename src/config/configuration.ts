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
}

export function loadConfig(): AppConfig {
  const transport = process.env.MCP_TRANSPORT === 'http' ? 'http' : 'stdio';

  return {
    apiBaseUrl:
      process.env.KODIPOINT_API_URL ?? 'http://localhost:3000/api/v1',
    transport,
    httpPort: Number(process.env.MCP_HTTP_PORT ?? 3100),
    defaultAccessToken: process.env.KODIPOINT_ACCESS_TOKEN,
  };
}
