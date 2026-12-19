import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { ApiClientService } from './api-client.service';
import type { AppConfig } from '../config/configuration';

const config: AppConfig = {
  apiBaseUrl: 'http://api.test/api/v1',
  transport: 'stdio',
  httpPort: 3100,
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiClientService', () => {
  let service: ApiClientService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    service = new ApiClientService(config);
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds URL with query params and sends bearer token', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [] }));

    await service.request({
      method: 'GET',
      path: '/properties',
      accessToken: 'tok123',
      query: { status: ['ACTIVE', 'INACTIVE'], name: 'Sunset', skip: undefined },
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe(
      'http://api.test/api/v1/properties?status=ACTIVE&status=INACTIVE&name=Sunset',
    );
    expect(init.headers.Authorization).toBe('Bearer tok123');
  });

  it('returns ok:false with parsed error body on non-2xx', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { message: 'Property not found' }),
    );

    const result = await service.request({
      method: 'GET',
      path: '/properties/123',
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(404);
    expect(result.data).toEqual({ message: 'Property not found' });
  });

  it('returns ok:false status 0 when fetch throws', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await service.request({ method: 'GET', path: '/health' });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(0);
  });

  it('serializes body as JSON for POST', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 'p1' }));

    await service.request({
      method: 'POST',
      path: '/properties',
      body: { name: 'Test' },
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBe('{"name":"Test"}');
    expect(init.headers['Content-Type']).toBe('application/json');
  });
});
