import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ApiResult } from '@/api-client/api-client.service';

export function toToolResult(result: ApiResult): CallToolResult {
  const text =
    typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2);

  return {
    content: [
      {
        type: 'text',
        text: result.ok ? text : `HTTP ${result.status}: ${text}`,
      },
    ],
    isError: !result.ok,
  };
}

/** True when a tool result text carries a 401 from the Kodipoint API. */
export function isUnauthorizedResult(text: string): boolean {
  return text.startsWith('HTTP 401:');
}
