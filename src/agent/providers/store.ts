/**
 * Provider records and the model-list cache.
 *
 * A record holds where the key *lives* (`keyRef`), never the key. Loading is
 * deliberately destructive: any unknown field — including anything that looks
 * like a key — is dropped on read, so a key pasted into a record by an older
 * build or a mistake cannot survive a round trip into storage or a trace.
 */
import type { ModelInfo, ProviderKind, ValidationState } from './registry';

export interface ProviderRecord {
  id: string;
  kind: ProviderKind;
  name: string;
  baseUrl: string;
  /** Name of the Android Keystore-backed entry. Never the key itself. */
  keyRef: string;
  /** Model that will actually run. Null until one is chosen. */
  defaultModel: string | null;
  createdAt: number;
  lastValidatedAt?: number;
  lastValidationState?: ValidationState;
}

/**
 * Storage that works in the app (localStorage) and in a node test run (memory),
 * so the record rules can be tested without a browser.
 */
const memory = new Map<string, string>();
const storage = {
  get(key: string): string | null {
    try {
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
    } catch {
      /* fall through to memory */
    }
    return memory.get(key) ?? null;
  },
  set(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
        return;
      }
    } catch {
      /* fall through to memory */
    }
    memory.set(key, value);
  },
  remove(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    memory.delete(key);
  },
};

/**
 * Test-only: write a raw value behind the store's back, so tests can prove that
 * a key which reached storage before the rule existed is dropped on read.
 */
export function seedRawForTests(key: string, value: string): void {
  storage.set(key, value);
}

/** Test-only: forget everything this module has stored. */
export function resetProviderStoreForTests(): void {
  for (const k of [PROVIDERS_KEY, ACTIVE_KEY, CACHE_KEY]) storage.remove(k);
  memory.clear();
  notifyProviderListeners();
}

// ------------------------------------------------- G3 subscribe/notify ----

const providerListeners = new Set<() => void>();

/**
 * G3: synchronous change notification for provider records/active/cache.
 * Fires once per public write (saveProviders, setActiveProviderId,
 * putCachedModels, clearCachedModels). Subscriber errors are isolated.
 */
export function subscribeProviders(fn: () => void): () => void {
  providerListeners.add(fn);
  return () => {
    providerListeners.delete(fn);
  };
}

function notifyProviderListeners(): void {
  for (const fn of [...providerListeners]) {
    try {
      fn();
    } catch {
      /* isolate subscriber errors from the store */
    }
  }
}

const PROVIDERS_KEY = 'ei-providers-v1';
const ACTIVE_KEY = 'ei-active-provider-v1';
const CACHE_KEY = 'ei-model-cache-v1';

export const MODEL_CACHE_TTL_MS = 30 * 60 * 1000;

const ALLOWED_FIELDS = new Set([
  'id',
  'kind',
  'name',
  'baseUrl',
  'keyRef',
  'defaultModel',
  'createdAt',
  'lastValidatedAt',
  'lastValidationState',
]);

/** Keeps only the fields a record is allowed to have. */
export function sanitizeRecord(raw: unknown): ProviderRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) return null;
  if (typeof r.kind !== 'string') return null;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(r)) {
    if (ALLOWED_FIELDS.has(key)) out[key] = r[key];
  }
  const kind = r.kind as ProviderKind;
  if (!['openai', 'anthropic', 'gemini', 'openrouter', 'custom'].includes(kind)) return null;
  return {
    id: String(out.id),
    kind,
    name: typeof out.name === 'string' && out.name ? out.name : String(kind),
    baseUrl: typeof out.baseUrl === 'string' ? out.baseUrl : '',
    keyRef: typeof out.keyRef === 'string' ? out.keyRef : String(out.id),
    defaultModel: typeof out.defaultModel === 'string' && out.defaultModel ? out.defaultModel : null,
    createdAt: typeof out.createdAt === 'number' ? out.createdAt : 0,
    lastValidatedAt:
      typeof out.lastValidatedAt === 'number' ? out.lastValidatedAt : undefined,
    lastValidationState:
      typeof out.lastValidationState === 'string'
        ? (out.lastValidationState as ValidationState)
        : undefined,
  };
}

export function loadProviders(): ProviderRecord[] {
  try {
    const raw = storage.get(PROVIDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeRecord).filter((p): p is ProviderRecord => p !== null);
  } catch {
    return [];
  }
}

export function saveProviders(list: ProviderRecord[]): void {
  // Sanitise on the way out too: this is the last gate before storage.
  const clean = list.map((p) => sanitizeRecord(p)).filter((p): p is ProviderRecord => p !== null);
  storage.set(PROVIDERS_KEY, JSON.stringify(clean));
  notifyProviderListeners();
}

export function newProviderId(): string {
  return `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function activeProviderId(): string | null {
  return storage.get(ACTIVE_KEY);
}

export function setActiveProviderId(id: string | null): void {
  if (id === null) storage.remove(ACTIVE_KEY);
  else storage.set(ACTIVE_KEY, id);
  notifyProviderListeners();
}

export function activeProvider(list: ProviderRecord[]): ProviderRecord | null {
  const id = activeProviderId();
  if (id) {
    const found = list.find((p) => p.id === id);
    if (found) return found;
  }
  return list[0] ?? null;
}

// ------------------------------------------------------------ model cache ----

interface CacheEntry {
  fetchedAt: number;
  models: ModelInfo[];
}

type CacheMap = Record<string, CacheEntry>;

function loadCache(): CacheMap {
  try {
    const raw = storage.get(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CacheMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function cachedModels(providerId: string, now = Date.now()): ModelInfo[] | null {
  const entry = loadCache()[providerId];
  if (!entry || !Array.isArray(entry.models)) return null;
  if (now - entry.fetchedAt > MODEL_CACHE_TTL_MS) return null;
  return entry.models;
}

export function cacheAgeMs(providerId: string, now = Date.now()): number | null {
  const entry = loadCache()[providerId];
  return entry ? now - entry.fetchedAt : null;
}

export function putCachedModels(providerId: string, models: ModelInfo[], now = Date.now()): void {
  const cache = loadCache();
  cache[providerId] = { fetchedAt: now, models };
  // The cache lives under its own key, separate from the provider records, so a
  // failed or stale list can never damage a record.
  storage.set(CACHE_KEY, JSON.stringify(cache));
  notifyProviderListeners();
}

export function clearCachedModels(providerId: string): void {
  const cache = loadCache();
  delete cache[providerId];
  storage.set(CACHE_KEY, JSON.stringify(cache));
  notifyProviderListeners();
}

/** Header text for the model chip: whatever will actually run. */
export function activeModelLabel(
  list: ProviderRecord[],
  debugAllowsMock: boolean,
): { label: string; provider: string | null } {
  const p = activeProvider(list);
  if (!p) return { label: debugAllowsMock ? 'mock' : 'no model', provider: null };
  if (!p.defaultModel) return { label: 'no model picked', provider: p.name };
  return { label: p.defaultModel, provider: p.name };
}
