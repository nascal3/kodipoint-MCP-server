import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiProvider } from './gemini.provider';
import type { GenerateInput } from './llm.types';

function mockFetch(body: unknown, ok = true, status = 200) {
  const fn = vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

const baseInput: GenerateInput = {
  system: 'You are helpful.',
  transcript: [{ type: 'user', text: 'hi' }],
  tools: [
    {
      name: 'properties_list',
      description: 'List properties',
      parameters: {
        type: 'object',
        properties: {
          search: { type: 'string', description: 'Free text' },
          minRent: { anyOf: [{ type: 'number' }, { type: 'null' }] },
          officeAddress: { type: ['string', 'null'] },
        },
        required: ['search'],
        additionalProperties: false,
        $schema: 'http://json-schema.org/draft-07/schema#',
      },
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('GeminiProvider', () => {
  it('sends system instruction, contents and sanitized function declarations', async () => {
    const fetchMock = mockFetch({
      candidates: [{ content: { parts: [{ text: 'Hello!' }] } }],
    });
    const provider = new GeminiProvider('test-key', ['gemini-3.5-flash-lite']);

    const out = await provider.generate(baseInput);

    expect(out).toEqual({ text: 'Hello!', calls: [] });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/models/gemini-3.5-flash-lite:generateContent');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-key',
    );

    const body = JSON.parse(init.body as string);
    expect(body.systemInstruction.parts[0].text).toBe('You are helpful.');
    expect(body.contents).toEqual([
      { role: 'user', parts: [{ text: 'hi' }] },
    ]);

    const decl = body.tools[0].functionDeclarations[0];
    expect(decl.name).toBe('properties_list');
    // Unsupported JSON Schema keys are stripped, unions preserved.
    expect(decl.parameters.additionalProperties).toBeUndefined();
    expect(decl.parameters.$schema).toBeUndefined();
    expect(decl.parameters.properties.minRent.anyOf).toEqual([
      { type: 'number' },
      { type: 'null' },
    ]);
    expect(decl.parameters.properties.officeAddress).toEqual({
      type: 'string',
      nullable: true,
    });
  });

  it('translates assistant tool calls and tool results into Gemini contents', async () => {
    const fetchMock = mockFetch({
      candidates: [
        {
          content: {
            parts: [
              {
                functionCall: {
                  name: 'properties_list',
                  args: { search: 'x' },
                  id: 'call_123',
                },
                thoughtSignature: 'sig_123',
              },
            ],
          },
        },
      ],
    });
    const provider = new GeminiProvider('k', ['m']);

    const out = await provider.generate({
      system: 's',
      transcript: [
        { type: 'user', text: 'find flats' },
        {
          type: 'assistant',
          text: 'Let me check.',
          calls: [
            {
              name: 'properties_list',
              arguments: { search: 'x' },
              id: 'call_123',
              thoughtSignature: 'sig_123',
            },
          ],
        },
        { type: 'tool', name: 'properties_list', result: '[{"id":1}]' },
        { type: 'tool', name: 'other_tool', result: 'ok' },
      ],
      tools: [],
    });

    expect(out.calls).toEqual([
      {
        name: 'properties_list',
        arguments: { search: 'x' },
        id: 'call_123',
        thoughtSignature: 'sig_123',
      },
    ]);

    const body = JSON.parse(
      (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string,
    );
    expect(body.contents).toEqual([
      { role: 'user', parts: [{ text: 'find flats' }] },
      {
        role: 'model',
        parts: [
          { text: 'Let me check.' },
          {
            functionCall: {
              name: 'properties_list',
              args: { search: 'x' },
              id: 'call_123',
            },
            thoughtSignature: 'sig_123',
          },
        ],
      },
      // Consecutive tool results merge into one user turn
      {
        role: 'user',
        parts: [
          {
            functionResponse: {
              name: 'properties_list',
              response: { result: '[{"id":1}]' },
            },
          },
          {
            functionResponse: {
              name: 'other_tool',
              response: { result: 'ok' },
            },
          },
        ],
      },
    ]);
    // No tools declared -> no tools key in the request
    expect(body.tools).toBeUndefined();
  });

  it('throws on API errors', async () => {
    mockFetch({ error: { message: 'bad key' } }, false, 400);
    const provider = new GeminiProvider('bad', ['m']);
    await expect(provider.generate(baseInput)).rejects.toThrow(
      'Gemini API 400',
    );
  });

  it('extracts error.message from JSON error bodies', async () => {
    mockFetch(
      {
        error: {
          code: 503,
          message:
            'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.',
          status: 'UNAVAILABLE',
        },
      },
      false,
      503,
    );
    const provider = new GeminiProvider('k', ['m']);
    await expect(provider.generate(baseInput)).rejects.toThrow(
      'Gemini API 503: This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.',
    );
  });

  it('falls back to the next model when one is unavailable', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({}),
        text: async () => '{"error":{"message":"model not found"}}',
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'fallback works' }] } }],
        }),
        text: async () => '',
      });
    vi.stubGlobal('fetch', fetchMock);

    const provider = new GeminiProvider('k', ['old-model', 'new-model']);
    const out = await provider.generate(baseInput);

    expect(out.text).toBe('fallback works');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain('/models/old-model:');
    expect(fetchMock.mock.calls[1][0]).toContain('/models/new-model:');
  });

  it('does not fall back on non-model errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({}),
      text: async () => '{"error":{"message":"quota exceeded"}}',
    });
    vi.stubGlobal('fetch', fetchMock);

    const provider = new GeminiProvider('k', ['m1', 'm2']);
    await expect(provider.generate(baseInput)).rejects.toThrow(
      'Gemini API 429',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
