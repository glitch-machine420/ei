/**
 * Provider request contracts.
 *
 * Every provider is validated through its models-list endpoint as a plain GET:
 * zero tokens are spent and no request body is ever sent. (The reference build
 * validated Anthropic with an empty POST body and got
 * `400 request body is not valid JSON: EOF while parsing` — that class of
 * mistake must be impossible here, so `method` is the literal 'GET'.)
 *
 * The key never travels through this module: these specs name *where* the key
 * goes, and the native HTTP bridge attaches it after decrypting it inside
 * Android Keystore.
 */

import { EI_DEBUG } from '../../core/debug';

export type ProviderKind = 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'custom';

export const PROVIDER_KINDS: { kind: ProviderKind; label: string; defaultBase: string }[] = [
  { kind: 'openai', label: 'OpenAI', defaultBase: 'https://api.openai.com/v1' },
  { kind: 'anthropic', label: 'Anthropic', defaultBase: 'https://api.anthropic.com' },
  { kind: 'gemini', label: 'Gemini', defaultBase: 'https://generativelanguage.googleapis.com' },
  { kind: 'openrouter', label: 'OpenRouter', defaultBase: 'https://openrouter.ai/api/v1' },
  { kind: 'custom', label: 'OpenAI-compatible', defaultBase: '' },
];

export interface KeyHeader {
  name: string;
  /** e.g. "Bearer " — empty for providers that take the bare key. */
  prefix: string;
}

export interface RequestSpec {
  /** Always GET: validation is read-only. */
  method: 'GET';
  url: string;
  keyHeader: KeyHeader;
  /** Non-secret headers only. */
  headers: Record<string, string>;
}

export function defaultBaseFor(kind: ProviderKind): string {
  return PROVIDER_KINDS.find((k) => k.kind === kind)?.defaultBase ?? '';
}

/** Drops trailing slashes and whitespace so the path is built predictably. */
export function normalizeBase(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
}

/** Resolves and safety-checks a provider base URL (https, or debug loopback). */
export function resolveBase(kind: ProviderKind, baseUrl: string): string {
  const base = normalizeBase(baseUrl) || defaultBaseFor(kind);
  if (!base) throw new Error('a base URL is required for a custom provider');
  // https is the rule. The one exception mirrors the native plugin exactly: a
  // twin build may talk to a fake provider on loopback over `adb reverse`.
  const loopback = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(base);
  if (!/^https:\/\//i.test(base) && !(EI_DEBUG && loopback)) {
    throw new Error('base URL must use https');
  }
  return base;
}

/**
 * OpenRouter's models list is public: it answers 200 for any (or no) key, so
 * it can never prove a key. The authenticated key-info endpoint
 * (GET /auth/key) is the only honest validation signal for OpenRouter.
 */
export function keyInfoRequest(kind: ProviderKind, baseUrl: string): RequestSpec {
  if (kind !== 'openrouter') throw new Error('key-info validation is OpenRouter-only');
  const base = resolveBase(kind, baseUrl);
  return {
    method: 'GET',
    url: `${base}/auth/key`,
    keyHeader: { name: 'Authorization', prefix: 'Bearer ' },
    headers: {},
  };
}

/**
 * The models-list request for a provider. Throws when a custom provider has no
 * base URL — a request to nowhere is not a validation.
 */
export function modelsRequest(kind: ProviderKind, baseUrl: string): RequestSpec {
  const base = resolveBase(kind, baseUrl);

  switch (kind) {
    case 'openai':
    case 'openrouter':
    case 'custom':
      return {
        method: 'GET',
        url: `${base}/models`,
        keyHeader: { name: 'Authorization', prefix: 'Bearer ' },
        headers: {},
      };
    case 'anthropic':
      return {
        method: 'GET',
        url: `${base}/v1/models`,
        keyHeader: { name: 'x-api-key', prefix: '' },
        headers: { 'anthropic-version': '2023-06-01' },
      };
    case 'gemini':
      // The key goes in a header, never in the URL: URLs end up in logs and
      // crash reports, and a key in a URL is a leaked key.
      return {
        method: 'GET',
        url: `${base}/v1beta/models`,
        keyHeader: { name: 'x-goog-api-key', prefix: '' },
        headers: {},
      };
  }
}

export interface ModelInfo {
  id: string;
  label?: string;
}

/** Parses a models-list body. A body we cannot read is not an empty list. */
export function parseModels(kind: ProviderKind, body: unknown): ModelInfo[] {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') throw new Error('malformed response: not a JSON object');

  if (kind === 'gemini') {
    const models = b.models;
    if (!Array.isArray(models)) throw new Error('malformed response: no models array');
    return models
      .map((m) => m as Record<string, unknown>)
      .filter((m) => {
        const methods = m.supportedGenerationMethods;
        // Only chat-capable models are worth offering; a pure embedding model
        // would look like a text model and then fail at the first message.
        return Array.isArray(methods) ? methods.includes('generateContent') : false;
      })
      .map((m) => ({
        id: String(m.name ?? '').replace(/^models\//, ''),
        label: typeof m.displayName === 'string' ? m.displayName : undefined,
      }))
      .filter((m) => m.id.length > 0);
  }

  const data = b.data;
  if (!Array.isArray(data)) throw new Error('malformed response: no data array');
  return data
    .map((m) => m as Record<string, unknown>)
    .map((m) => ({
      id: typeof m.id === 'string' ? m.id : typeof m.name === 'string' ? m.name : '',
      // OpenRouter calls the human label `name`; OpenAI and Anthropic use
      // `display_name` (Anthropic) or nothing at all.
      label:
        typeof m.display_name === 'string'
          ? m.display_name
          : kind === 'openrouter' && typeof m.name === 'string'
            ? m.name
            : undefined,
    }))
    .filter((m) => m.id.length > 0);
}

export type ValidationState =
  | 'valid'
  | 'bad-key'
  | 'rate-limited'
  | 'refused'
  | 'provider-error'
  | 'network'
  | 'malformed';

export interface ValidationReport {
  state: ValidationState;
  /** "2xx" / "4xx" / "5xx" / "none" — shown to the owner as-is. */
  statusClass: string;
  /** The provider's own error type, when it said one. */
  providerErrorType: string;
  /** Redacted, length-capped message. */
  message: string;
  httpStatus: number | null;
}

const KEY_LIKE = /\b(sk-[A-Za-z0-9_-]{4,}|AIza[A-Za-z0-9_-]{8,}|Bearer\s+[A-Za-z0-9._-]{8,})\b/g;

/** Nothing that looks like a secret may reach the UI, a trace or a log. */
export function redact(text: string): string {
  return text.replace(KEY_LIKE, '[redacted]').slice(0, 300);
}

export function statusClassOf(status: number | null): string {
  if (status === null) return 'none';
  if (status >= 200 && status < 300) return '2xx';
  if (status >= 400 && status < 500) return '4xx';
  if (status >= 500) return '5xx';
  return 'other';
}

/** Pulls the provider's own error type out of its error envelope. */
export function providerErrorType(kind: ProviderKind, body: unknown): string {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') return '';
  const err = b.error as Record<string, unknown> | string | undefined;
  if (kind === 'gemini') {
    if (err && typeof err === 'object') {
      const status = (err as Record<string, unknown>).status;
      if (typeof status === 'string') return status;
    }
    return '';
  }
  if (err && typeof err === 'object') {
    const t = (err as Record<string, unknown>).type;
    if (typeof t === 'string') return t;
    const code = (err as Record<string, unknown>).code;
    if (typeof code === 'string') return code;
  }
  const type = b.type;
  return typeof type === 'string' ? type : '';
}

export function messageOf(body: unknown): string {
  if (typeof body === 'string') return body;
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') return '';
  const err = b.error;
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object') {
    const m = (err as Record<string, unknown>).message;
    if (typeof m === 'string') return m;
  }
  if (typeof b.message === 'string') return b.message;
  return '';
}

export interface ClassifyInput {
  kind: ProviderKind;
  /** null when the request never got a response (offline, TLS, timeout). */
  httpStatus: number | null;
  /** Parsed JSON body, or null when it was not JSON. */
  parsed: unknown;
  /** Raw body, for the message when parsing failed. */
  rawText?: string;
  /** Native error code such as "timeout" or "network". */
  transportError?: string;
}

/**
 * Turns a response into an honest verdict. A 403 is a key problem; a 429 is not;
 * an unreadable 200 is not "invalid key" either.
 */
export function classifyResponse(input: ClassifyInput): ValidationReport {
  const { kind, httpStatus, parsed } = input;
  const cls = statusClassOf(httpStatus);
  const type = providerErrorType(kind, parsed);
  const raw = messageOf(parsed) || input.rawText || '';

  if (httpStatus === null) {
    return {
      state: 'network',
      statusClass: cls,
      providerErrorType: '',
      httpStatus: null,
      message: redact(
        input.transportError === 'timeout'
          ? 'the provider did not answer in time'
          : input.transportError === 'tls'
            ? 'TLS could not be established'
            : 'no connection to the provider',
      ),
    };
  }
  const invalidKeyMarker = /api key not valid|API_KEY_INVALID/i.test(`${raw} ${type}`);
  if (httpStatus === 401 || httpStatus === 403 || (httpStatus === 400 && invalidKeyMarker)) {
    return {
      state: 'bad-key',
      statusClass: cls,
      providerErrorType: type,
      httpStatus,
      message: redact(raw || 'the provider rejected this key'),
    };
  }
  if (httpStatus === 429) {
    return {
      state: 'rate-limited',
      statusClass: cls,
      providerErrorType: type,
      httpStatus,
      message: redact(raw || 'the provider is rate limiting this key'),
    };
  }
  if (httpStatus >= 400) {
    return {
      state: httpStatus >= 500 ? 'provider-error' : 'refused',
      statusClass: cls,
      providerErrorType: type,
      httpStatus,
      message: redact(raw || `the provider refused the models request (HTTP ${httpStatus})`),
    };
  }
  if (parsed === null) {
    return {
      state: 'malformed',
      statusClass: cls,
      providerErrorType: '',
      httpStatus,
      message: redact('the provider answered with something that is not JSON'),
    };
  }
  try {
    const models = parseModels(kind, parsed);
    if (models.length === 0) {
      return {
        state: 'malformed',
        statusClass: cls,
        providerErrorType: '',
        httpStatus,
        message: 'the key works but the provider listed no usable models',
      };
    }
    return {
      state: 'valid',
      statusClass: cls,
      providerErrorType: '',
      httpStatus,
      message: `${models.length} models available`,
    };
  } catch (e) {
    return {
      state: 'malformed',
      statusClass: cls,
      providerErrorType: '',
      httpStatus,
      message: redact(e instanceof Error ? e.message : 'the models list could not be read'),
    };
  }
}

// ------------------------------------------------------------ capabilities ----

export type CapabilitySource = 'api' | 'table' | 'unknown';

export interface Capabilities {
  text: CapabilitySource;
  image: CapabilitySource;
  stt: CapabilitySource;
}

/** A model is only ever "supported" when a source says so. Unknown is not yes. */
export function isSupported(source: CapabilitySource): boolean {
  return source === 'api' || source === 'table';
}

/**
 * Provider-level defaults. `api` means the provider reports it per model, which
 * ei does not consume yet, so it is honestly `unknown` until a table entry or a
 * model-list signal exists.
 */
export function providerCapabilities(kind: ProviderKind): Capabilities {
  switch (kind) {
    case 'openai':
      // OpenAI has speech-to-text models, but not every model can transcribe, so
      // the provider default stays unknown and only the table grants it.
      return { text: 'table', image: 'unknown', stt: 'unknown' };
    case 'anthropic':
      return { text: 'table', image: 'api', stt: 'unknown' };
    case 'gemini':
      return { text: 'table', image: 'table', stt: 'unknown' };
    case 'openrouter':
      return { text: 'table', image: 'unknown', stt: 'unknown' };
    case 'custom':
      return { text: 'unknown', image: 'unknown', stt: 'unknown' };
  }
}

/** Small, explicit table of models ei knows something concrete about. */
const MODEL_TABLE: Record<string, Partial<Capabilities>> = {
  'gpt-4o': { image: 'table', text: 'table' },
  'gpt-4o-mini': { image: 'table', text: 'table' },
  'gpt-4.1': { image: 'table', text: 'table' },
  'whisper-1': { stt: 'table' },
  'gpt-4o-transcribe': { stt: 'table' },
  'gemini-2.0-flash': { image: 'table', text: 'table' },
  'gemini-2.5-flash': { image: 'table', text: 'table' },
  'gemini-2.5-pro': { image: 'table', text: 'table' },
  'claude-sonnet-4-5': { image: 'table', text: 'table' },
  'claude-opus-4-1': { image: 'table', text: 'table' },
};

export function modelCapabilities(kind: ProviderKind, modelId: string | null): Capabilities {
  const base = providerCapabilities(kind);
  // A custom endpoint is only "OpenAI-compatible" in shape: a model id that
  // happens to look familiar there is not evidence of anything.
  if (kind === 'custom' || !modelId) return base;
  const key = Object.keys(MODEL_TABLE).find((k) => modelId.toLowerCase().startsWith(k));
  if (!key) return base;
  return { ...base, ...MODEL_TABLE[key] };
}

/** The mic is offered only when the active provider *and* model can transcribe. */
export function showsMicrophone(kind: ProviderKind | null, modelId: string | null): boolean {
  if (!kind) return false;
  const caps = modelCapabilities(kind, modelId);
  return isSupported(caps.stt);
}
