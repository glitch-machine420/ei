import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateProvider, type HttpClient } from '../src/agent/providers/validate';
import { classifyResponse, keyInfoRequest, modelsRequest } from '../src/agent/providers/registry';
import type { HttpGetOptions } from '../src/agent/providers/keys';

/**
 * R1 (D0): OpenRouter's public models list returns 200 for any key, so a bad
 * OpenRouter key must never validate from the models list alone. The verdict
 * comes from the authenticated key-info endpoint (GET /auth/key).
 */

const rec = { kind: 'openrouter' as const, baseUrl: 'https://openrouter.ai/api/v1', keyRef: 'or1' };
const AUTH_FIXTURE = JSON.parse(
  readFileSync('tests/fixtures/real-providers/openrouter-auth.json', 'utf8'),
);

function scripted(responses: Array<{ status: number; body: string; ms: number; truncated?: boolean } | Error>) {
  const calls: HttpGetOptions[] = [];
  let i = 0;
  const http: HttpClient = async (o) => {
    calls.push(o);
    const r = responses[Math.min(i++, responses.length - 1)];
    if (r instanceof Error) throw r;
    return r;
  };
  return { http, calls };
}

describe('openrouter key-info validation (R1)', () => {
  it('key-info request targets /auth/key with the Bearer header, never a URL key', () => {
    const spec = keyInfoRequest('openrouter', rec.baseUrl);
    expect(spec.method).toBe('GET');
    expect(spec.url).toBe('https://openrouter.ai/api/v1/auth/key');
    expect(spec.keyHeader).toEqual({ name: 'Authorization', prefix: 'Bearer ' });
    expect(spec.url).not.toMatch(/key=/);
    expect(() => keyInfoRequest('openai', '')).toThrow(/OpenRouter-only/);
  });

  it('real unauthenticated fixture classifies as bad-key', () => {
    expect(AUTH_FIXTURE.status).toBe(401);
    const r = classifyResponse({
      kind: 'openrouter',
      httpStatus: AUTH_FIXTURE.status,
      parsed: AUTH_FIXTURE.body,
      rawText: '',
    });
    expect(r.state).toBe('bad-key');
  });

  it('bogus key gives bad-key and the public models list is never fetched', async () => {
    const { http, calls } = scripted([
      { status: 401, body: JSON.stringify(AUTH_FIXTURE.body), ms: 5 },
      // Even though the public list would answer 200, it must not be consulted.
      { status: 200, body: JSON.stringify({ data: [{ id: 'x/y' }] }), ms: 5 },
    ]);
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('bad-key');
    expect(out.report.httpStatus).toBe(401);
    expect(out.models).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://openrouter.ai/api/v1/auth/key');
    expect(calls[0].keyHeaderName).toBe('Authorization');
  });

  it('no saved key gives refused without any request succeeding', async () => {
    const enokey = Object.assign(new Error('no key saved for this provider'), { code: 'ENOKEY' });
    const { http, calls } = scripted([enokey]);
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('refused');
    expect(out.report.message).toMatch(/no key saved/);
    expect(out.models).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://openrouter.ai/api/v1/auth/key');
  });

  it('proven key then fetches the public list and validates with models', async () => {
    const { http, calls } = scripted([
      { status: 200, body: JSON.stringify({ data: { label: 'probe', usage: 0 } }), ms: 5 },
      { status: 200, body: JSON.stringify({ data: [{ id: 'a/b' }, { id: 'c/d' }] }), ms: 5 },
    ]);
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('valid');
    expect(out.models.map((m) => m.id)).toEqual(['a/b', 'c/d']);
    expect(calls.map((c) => c.url)).toEqual([
      'https://openrouter.ai/api/v1/auth/key',
      'https://openrouter.ai/api/v1/models',
    ]);
    expect(modelsRequest('openrouter', rec.baseUrl).url).toBe('https://openrouter.ai/api/v1/models');
  });

  it('proven key with a truncated models body is malformed, not valid', async () => {
    const { http } = scripted([
      { status: 200, body: JSON.stringify({ data: { label: 'probe' } }), ms: 5 },
      { status: 200, body: '{"data":[{"id":"a"', ms: 5, truncated: true },
    ]);
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('malformed');
    expect(out.models).toEqual([]);
  });

  it('non-auth key-info failures keep honest classes (429 rate-limited)', async () => {
    const { http, calls } = scripted([
      { status: 429, body: JSON.stringify({ error: { message: 'slow down' } }), ms: 5 },
    ]);
    const out = await validateProvider(rec, http);
    expect(out.report.state).toBe('rate-limited');
    expect(calls).toHaveLength(1);
  });
});
