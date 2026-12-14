import { describe, expect, it, vi } from 'vitest';
import { validateProvider, type HttpClient } from '../src/agent/providers/validate';
import type { HttpGetOptions } from '../src/agent/providers/keys';

/**
 * The validation contract: exactly one GET to the models endpoint, the key named
 * in a header (never a URL), and a verdict that does not blame the key for
 * anything that is not an authentication failure.
 */

const rec = { kind: 'openai' as const, baseUrl: 'https://api.openai.com/v1', keyRef: 'p1' };

function recorder(response: () => Promise<{ status: number; body: string; ms: number }>) {
  const calls: HttpGetOptions[] = [];
  const http: HttpClient = async (o) => {
    calls.push(o);
    return response();
  };
  return { http, calls };
}

describe('validateProvider', () => {
  it('makes one GET to /models with the key in the Authorization header', async () => {
    const { http, calls } = recorder(async () => ({
      status: 200,
      body: JSON.stringify({ data: [{ id: 'gpt-4o' }, { id: 'gpt-4o-mini' }] }),
      ms: 40,
    }));
    const out = await validateProvider(rec, http);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.openai.com/v1/models');
    expect(calls[0].keyHeaderName).toBe('Authorization');
    expect(calls[0].keyHeaderPrefix).toBe('Bearer ');
    expect(calls[0].url).not.toMatch(/key=|Authorization/);
    expect(out.report.state).toBe('valid');
    expect(out.models.map((m) => m.id)).toEqual(['gpt-4o', 'gpt-4o-mini']);
  });

  it('does not accept a request body anywhere in the flow', async () => {
    const { http, calls } = recorder(async () => ({ status: 200, body: '{"data":[{"id":"x"}]}', ms: 1 }));
    await validateProvider(rec, http);
    expect(Object.keys(calls[0])).not.toContain('method');
    expect(Object.keys(calls[0])).not.toContain('body');
    expect(Object.keys(calls[0])).not.toContain('data');
  });

  it('sends anthropic-version for Anthropic', async () => {
    const { http, calls } = recorder(async () => ({ status: 200, body: '{"data":[{"id":"claude"}]}', ms: 1 }));
    await validateProvider({ kind: 'anthropic', baseUrl: '', keyRef: 'a' }, http);
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/models');
    expect(calls[0].keyHeaderName).toBe('x-api-key');
    expect(calls[0].headers).toEqual({ 'anthropic-version': '2023-06-01' });
  });

  it('reports a 401 as a bad key and keeps no models', async () => {
    const { http } = recorder(async () => ({
      status: 401,
      body: JSON.stringify({ error: { message: 'Incorrect API key provided: sk-ei-CANARY-0000' } }),
      ms: 5,
    }));
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('bad-key');
    expect(out.report.httpStatus).toBe(401);
    expect(out.models).toEqual([]);
    expect(JSON.stringify(out)).not.toContain('sk-ei-CANARY-0000');
  });

  it('separates a rate limit from a bad key', async () => {
    const { http } = recorder(async () => ({ status: 429, body: '{"error":{"type":"rate_limit_error"}}', ms: 5 }));
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('rate-limited');
    expect(out.report.providerErrorType).toBe('rate_limit_error');
  });

  it('a transport failure is a network verdict, not a key verdict', async () => {
    const http: HttpClient = async () => {
      throw Object.assign(new Error('timeout'), { code: 'timeout' });
    };
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('network');
    expect(out.report.message).toMatch(/did not answer in time/);
  });

  it('TLS failure is reported as TLS', async () => {
    const http: HttpClient = async () => {
      throw Object.assign(new Error('tls'), { code: 'tls' });
    };
    expect((await validateProvider(rec, http)).report.message).toMatch(/TLS/);
  });

  it('malformed JSON on a 200 is malformed, not valid', async () => {
    const { http } = recorder(async () => ({ status: 200, body: '<html>not json</html>', ms: 2 }));
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('malformed');
    expect(out.models).toEqual([]);
  });

  it('a custom provider without a base URL never makes a request', async () => {
    const spy = vi.fn();
    const out = await validateProvider(
      { kind: 'custom', baseUrl: '', keyRef: 'c' },
      async (o) => {
        spy(o);
        return { status: 200, body: '{}', ms: 1 };
      },
    );
    expect(spy).not.toHaveBeenCalled();
    expect(out.report.state).toBe('refused');
    expect(out.report.message).toMatch(/base URL/);
  });

  it('gemini validation keeps the key out of the URL and filters chat models', async () => {
    const { http, calls } = recorder(async () => ({
      status: 200,
      body: JSON.stringify({
        models: [
          { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/embed', supportedGenerationMethods: ['embedContent'] },
        ],
      }),
      ms: 3,
    }));
    const out = await validateProvider({ kind: 'gemini', baseUrl: '', keyRef: 'g' }, http);
    expect(calls[0].url).toBe('https://generativelanguage.googleapis.com/v1beta/models');
    expect(calls[0].url).not.toContain('key=');
    expect(calls[0].keyHeaderName).toBe('x-goog-api-key');
    expect(out.models.map((m) => m.id)).toEqual(['gemini-2.5-flash']);
  });
});
