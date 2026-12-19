import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/configuration';
import { tokenStorage, TokenStore } from './token-context';

export interface ApiRequestOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  accessToken?: string;
  query?: Record<string, string | number | boolean | string[] | undefined>;
  body?: unknown;
}

export interface ApiResult {
  ok: boolean;
  status: number;
  data: unknown;
}

@Injectable()
export class ApiClientService {
  private readonly logger = new Logger(ApiClientService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly tokenStore: TokenStore,
  ) {}

  async request(options: ApiRequestOptions): Promise<ApiResult> {
    const url = new URL(`${this.config.apiBaseUrl}${options.path}`);

    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          value.forEach((v) => url.searchParams.append(key, String(v)));
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    // Resolution order: explicit tool arg > per-request header token
    // (HTTP transport) > session token (stdio auth_set_token) > env default.
    const token =
      options.accessToken ??
      tokenStorage.getStore() ??
      this.tokenStore.get() ??
      this.config.defaultAccessToken;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: options.method,
        headers,
        body:
          options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    } catch (error) {
      this.logger.error(`Request to ${url} failed`, error);
      return {
        ok: false,
        status: 0,
        data: {
          error: 'Failed to reach the Kodipoint API',
          detail: String(error),
        },
      };
    }

    const text = await response.text();
    let data: unknown = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Non-JSON response (e.g. file download) — return raw text.
    }

    if (!response.ok) {
      this.logger.warn(`${options.method} ${url} -> ${response.status}`);
    }

    return { ok: response.ok, status: response.status, data };
  }
}
