import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ApiResult } from '../api-client/api-client.service';

export function toToolResult(result: ApiResult): CallToolResult {
  const text =
    typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2);

  return {
    content: [{ type: 'text', text }],
    isError: !result.ok,
  };
}
