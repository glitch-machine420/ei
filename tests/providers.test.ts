import { beforeEach, describe, expect, it } from 'vitest';
import {
  classifyResponse,
  defaultBaseFor,
  isSupported,
  messageOf,
  modelCapabilities,
  modelsRequest,
  normalizeBase,
  parseModels,
  providerCapabilities,
  providerErrorType,
  redact,
  showsMicrophone,
  type ProviderKind,
} from '../src/agent/providers/registry';
import {
  activeModelLabel,
  activeProvider,
  cacheAgeMs,
  cachedModels,
  clearCachedModels,
  loadProviders,
  MODEL_CACHE_TTL_MS,
  putCachedModels,
  resetProviderStoreForTests,
  sanitizeRecord,
  seedRawForTests,
  saveProviders,
  setActiveProviderId,
  type ProviderRecord,
} from '../src/agent/providers/store';

const CANARY = 'sk-ei-CANARY-0000';

function record(over: Partial<ProviderRecord> = {}): ProviderRecord {
  return {
    id: 'p1',
    kind: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    keyRef: 'p1',
    defaultModel: null,
    createdAt: 1,
    ...over,
  };
}

describe('models request contract', () => {
  it('is always a GET, never a POST with a body', () => {
    for (const kind of ['openai', 'anthropic', 'gemini', 'openrouter', 'custom'] as ProviderKind[]) {
      const spec = modelsRequest(kind, kind === 'custom' ? 'https://example.test/v1' : '');
      expect(spec.method).toBe('GET');
      expect(spec).not.toHaveProperty('body');
      expect(spec).not.toHaveProperty('data');
    }
  });

  it('OpenAI uses Authorization: Bearer and /models', () => {
    const spec = modelsRequest('openai', 'https://api.openai.com/v1');
    expect(spec.url).toBe('https://api.openai.com/v1/models');
    expect(spec.keyHeader).toEqual({ name: 'Authorization', prefix: 'Bearer ' });
    expect(spec.headers).toEqual({});
  });

  it('OpenRouter uses Authorization: Bearer against its /models', () => {
    const spec = modelsRequest('openrouter', '');
    expect(spec.url).toBe('https://openrouter.ai/api/v1/models');
    expect(spec.keyHeader).toEqual({ name: 'Authorization', prefix: 'Bearer ' });
  });

  it('Anthropic uses x-api-key plus anthropic-version', () => {
    const spec = modelsRequest('anthropic', '');
    expect(spec.url).toBe('https://api.anthropic.com/v1/models');
    expect(spec.keyHeader).toEqual({ name: 'x-api-key', prefix: '' });
    expect(spec.headers).toEqual({ 'anthropic-version': '2023-06-01' });
  });

  it('Gemini uses x-goog-api-key and never puts the key in the URL', () => {
    const spec = modelsRequest('gemini', '');
    expect(spec.url).toBe('https://generativelanguage.googleapis.com/v1beta/models');
    expect(spec.keyHeader).toEqual({ name: 'x-goog-api-key', prefix: '' });
    expect(spec.url).not.toMatch(/key=/);
    expect(spec.url).not.toContain('AIza');
  });

  it('a custom provider builds against its own base', () => {
    const spec = modelsRequest('custom', 'https://llm.internal/v1/');
    expect(spec.url).toBe('https://llm.internal/v1/models');
    expect(spec.keyHeader.name).toBe('Authorization');
  });

  it('refuses a custom provider without a base URL', () => {
    expect(() => modelsRequest('custom', '')).toThrow(/base URL is required/);
  });

  it('refuses a plaintext base URL', () => {
    expect(() => modelsRequest('custom', 'http://llm.internal/v1')).toThrow(/https/);
    expect(() => modelsRequest('custom', 'http://127.0.0.1.evil.test/v1')).toThrow(/https/);
  });

  it('allows loopback http only for the twin build (fake provider server)', () => {
    // The test run is a debug build, so the loopback exception applies here just
    // as it does on the phone. Release builds fail this guard (see the native
    // plugin's matching check and RELEASE_GATES.md).
    const spec = modelsRequest('custom', 'http://127.0.0.1:8787/ok/v1');
    expect(spec.url).toBe('http://127.0.0.1:8787/ok/v1/models');
  });

  it('normalises trailing slashes and whitespace', () => {
    expect(normalizeBase('  https://x.test/v1///  ')).toBe('https://x.test/v1');
    const a = modelsRequest('openai', 'https://x.test/v1/');
    const b = modelsRequest('openai', 'https://x.test/v1');
    expect(a.url).toBe(b.url);
  });

  it('exposes the documented defaults', () => {
    expect(defaultBaseFor('openai')).toBe('https://api.openai.com/v1');
    expect(defaultBaseFor('custom')).toBe('');
  });
});

describe('models parsing', () => {
  it('reads an OpenAI-style data array', () => {
    const models = parseModels('openai', { data: [{ id: 'gpt-4o' }, { id: 'gpt-4o-mini' }] });
    expect(models.map((m) => m.id)).toEqual(['gpt-4o', 'gpt-4o-mini']);
  });

  it('reads OpenRouter names', () => {
    const models = parseModels('openrouter', {
      data: [{ id: 'anthropic/claude-sonnet-4.5', name: 'Claude Sonnet 4.5' }],
    });
    expect(models[0].label).toBe('Claude Sonnet 4.5');
  });

  it('reads Anthropic display_name', () => {
    const models = parseModels('anthropic', {
      data: [{ id: 'claude-sonnet-4-5', display_name: 'Claude Sonnet 4.5' }],
    });
    expect(models[0]).toEqual({ id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' });
  });

  it('strips the models/ prefix from Gemini and keeps chat models only', () => {
    const models = parseModels('gemini', {
      models: [
        { name: 'models/gemini-2.5-flash', displayName: 'Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
      ],
    });
    expect(models).toEqual([{ id: 'gemini-2.5-flash', label: 'Flash' }]);
  });

  it('throws rather than returning an empty list for a wrong shape', () => {
    expect(() => parseModels('openai', {})).toThrow(/no data array/);
    expect(() => parseModels('gemini', { data: [] })).toThrow(/no models array/);
    expect(() => parseModels('openai', null)).toThrow(/not a JSON object/);
  });
});

describe('validation verdicts', () => {
  const base = { kind: 'openai' as ProviderKind, rawText: '' };

  it('a good key with models is valid', () => {
    const r = classifyResponse({ ...base, httpStatus: 200, parsed: { data: [{ id: 'gpt-4o' }] } });
    expect(r.state).toBe('valid');
    expect(r.statusClass).toBe('2xx');
    expect(r.message).toBe('1 models available');
  });

  it('401 and 403 are a bad key', () => {
    for (const status of [401, 403]) {
      const r = classifyResponse({
        ...base,
        httpStatus: status,
        parsed: { error: { type: 'invalid_request_error', message: 'Incorrect API key provided' } },
      });
      expect(r.state).toBe('bad-key');
      expect(r.statusClass).toBe('4xx');
      expect(r.providerErrorType).toBe('invalid_request_error');
      expect(r.httpStatus).toBe(status);
    }
  });

  it('429 is a rate limit, not an invalid key', () => {
    const r = classifyResponse({
      ...base,
      httpStatus: 429,
      parsed: { error: { type: 'rate_limit_error', message: 'slow down' } },
    });
    expect(r.state).toBe('rate-limited');
    expect(r.providerErrorType).toBe('rate_limit_error');
  });

  it('a 5xx is the provider failing, not the key', () => {
    const r = classifyResponse({ ...base, httpStatus: 503, parsed: { error: { message: 'later' } } });
    expect(r.state).toBe('provider-error');
    expect(r.statusClass).toBe('5xx');
  });

  it('a 400 with no body is refused, never "invalid key"', () => {
    const r = classifyResponse({ ...base, httpStatus: 400, parsed: null, rawText: '' });
    expect(r.state).toBe('refused');
    expect(r.message).toMatch(/HTTP 400/);
  });

  it('no response is a network verdict with a reason', () => {
    expect(classifyResponse({ ...base, httpStatus: null, parsed: null }).state).toBe('network');
    expect(
      classifyResponse({ ...base, httpStatus: null, parsed: null, transportError: 'timeout' }).message,
    ).toMatch(/did not answer in time/);
    expect(
      classifyResponse({ ...base, httpStatus: null, parsed: null, transportError: 'tls' }).message,
    ).toMatch(/TLS/);
  });

  it('200 with non-JSON is malformed, not valid', () => {
    const r = classifyResponse({ ...base, httpStatus: 200, parsed: null, rawText: '<html>hi</html>' });
    expect(r.state).toBe('malformed');
  });

  it('200 with an empty model list is malformed', () => {
    const r = classifyResponse({ ...base, httpStatus: 200, parsed: { data: [] } });
    expect(r.state).toBe('malformed');
    expect(r.message).toMatch(/no usable models/);
  });

  it('reads provider error envelopes', () => {
    expect(providerErrorType('gemini', { error: { status: 'PERMISSION_DENIED' } })).toBe('PERMISSION_DENIED');
    expect(providerErrorType('openai', { error: { code: 'insufficient_quota' } })).toBe('insufficient_quota');
    expect(messageOf({ error: { message: 'nope' } })).toBe('nope');
  });

  it('never echoes a key back in a message', () => {
    const r = classifyResponse({
      ...base,
      httpStatus: 401,
      parsed: { error: { message: `Incorrect API key provided: ${CANARY}` } },
    });
    expect(r.message).not.toContain(CANARY);
    expect(r.message).toContain('[redacted]');
  });
});

describe('redaction', () => {
  it('removes key-like tokens and bearer headers', () => {
    expect(redact(`key ${CANARY} rejected`)).not.toContain(CANARY);
    expect(redact('Authorization: Bearer abcdefghijklmnop')).not.toContain('abcdefghijklmnop');
    expect(redact('AIzaSyD-1234567890abcdef')).not.toContain('AIzaSyD');
  });

  it('caps the message length', () => {
    expect(redact('x'.repeat(5000)).length).toBeLessThanOrEqual(300);
  });
});

describe('capabilities never treat unknown as supported', () => {
  it('unknown is not supported', () => {
    expect(isSupported('unknown')).toBe(false);
    expect(isSupported('table')).toBe(true);
    expect(isSupported('api')).toBe(true);
  });

  it('a custom provider claims nothing', () => {
    const caps = providerCapabilities('custom');
    expect(caps).toEqual({ text: 'unknown', image: 'unknown', stt: 'unknown' });
  });

  it('the microphone appears only for a model with a known speech-to-text path', () => {
    expect(showsMicrophone('openai', 'whisper-1')).toBe(true);
    expect(showsMicrophone('openai', 'gpt-4o')).toBe(false);
    expect(showsMicrophone('custom', 'whisper-1')).toBe(false);
    expect(showsMicrophone('openai', null)).toBe(false);
    expect(showsMicrophone(null, null)).toBe(false);
  });

  it('table entries refine provider defaults', () => {
    expect(modelCapabilities('openai', 'gpt-4o-mini').image).toBe('table');
    expect(modelCapabilities('anthropic', 'claude-sonnet-4-5').image).toBe('table');
  });
});

describe('provider records can never hold a key', () => {
  beforeEach(() => resetProviderStoreForTests());

  it('drops a key field injected into a record', () => {
    const dirty = { ...record(), key: CANARY, apiKey: CANARY, secret: CANARY } as unknown;
    const clean = sanitizeRecord(dirty);
    expect(clean).not.toBeNull();
    expect(JSON.stringify(clean)).not.toContain(CANARY);
    expect(Object.keys(clean!)).not.toContain('key');
  });

  it('drops a key that reached storage before the rule existed', () => {
    seedRawForTests('ei-providers-v1', JSON.stringify([{ ...record(), key: CANARY }]));
    const loaded = loadProviders();
    expect(loaded).toHaveLength(1);
    expect(JSON.stringify(loaded)).not.toContain(CANARY);
    expect(loaded[0].keyRef).toBe('p1');
  });

  it('survives a round trip and ignores junk', () => {
    saveProviders([record({ defaultModel: 'gpt-4o' })]);
    expect(loadProviders()[0].defaultModel).toBe('gpt-4o');
    seedRawForTests('ei-providers-v1', 'not json');
    expect(loadProviders()).toEqual([]);
    seedRawForTests('ei-providers-v1', JSON.stringify([{ nope: true }, record()]));
    expect(loadProviders()).toHaveLength(1);
  });

  it('picks the active provider, falling back to the first', () => {
    const list = [record(), record({ id: 'p2', name: 'Second' })];
    setActiveProviderId('p2');
    expect(activeProvider(list)?.id).toBe('p2');
    setActiveProviderId('missing');
    expect(activeProvider(list)?.id).toBe('p1');
    setActiveProviderId(null);
    expect(activeProvider(list)?.id).toBe('p1');
    expect(activeProvider([])).toBeNull();
  });

  it('the header label names the model that will run', () => {
    expect(activeModelLabel([], false).label).toBe('no model');
    expect(activeModelLabel([], true).label).toBe('mock');
    expect(activeModelLabel([record()], true).label).toBe('no model picked');
    expect(activeModelLabel([record({ defaultModel: 'gpt-4o' })], true).label).toBe('gpt-4o');
  });
});

describe('model cache', () => {
  beforeEach(() => resetProviderStoreForTests());

  it('serves a fresh list and expires it after 30 minutes', () => {
    const now = 1_000_000;
    putCachedModels('p1', [{ id: 'gpt-4o' }], now);
    expect(cachedModels('p1', now + 1000)).toEqual([{ id: 'gpt-4o' }]);
    expect(cachedModels('p1', now + MODEL_CACHE_TTL_MS - 1)).toEqual([{ id: 'gpt-4o' }]);
    expect(cachedModels('p1', now + MODEL_CACHE_TTL_MS + 1)).toBeNull();
    expect(cacheAgeMs('p1', now + 500)).toBe(500);
    expect(cacheAgeMs('nope', now)).toBeNull();
  });

  it('clears one provider without touching another', () => {
    putCachedModels('p1', [{ id: 'a' }]);
    putCachedModels('p2', [{ id: 'b' }]);
    clearCachedModels('p1');
    expect(cachedModels('p1')).toBeNull();
    expect(cachedModels('p2')).toEqual([{ id: 'b' }]);
  });
});
