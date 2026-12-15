import type { RunState } from './types';
import { redact } from './traces';

const KEY = 'ei-session-v1';

interface SessionEnvelope {
  version: 1;
  savedAt: string;
  state: RunState;
}

export interface SessionStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

function browserStorage(): SessionStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Sessions older than this are expired on load (G1 item 3). */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function saveSession(state: RunState, storage: SessionStorage | null = browserStorage()): void {
  if (!storage) return;
  // G1 item 3: task text never persists (neither the task field nor the
  // user-role message echoing it), and the whole state passes through the
  // same deep redaction as traces/brain records before it touches storage
  // (blueprint finding 3). Assistant messages/plans/writes are kept.
  const withoutTask: RunState = {
    ...state,
    task: '',
    messages: state.messages.map((m) => (m.role === 'user' ? { ...m, text: '' } : m)),
  };
  const clean = redact(withoutTask).value as RunState;
  const env: SessionEnvelope = { version: 1, savedAt: new Date().toISOString(), state: clean };
  storage.setItem(KEY, JSON.stringify(env));
}

export function loadSession(storage: SessionStorage | null = browserStorage()): RunState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const env = JSON.parse(raw) as SessionEnvelope;
    if (env.version !== 1 || !env.state) return null;
    const savedAt = Date.parse(env.savedAt);
    if (!Number.isFinite(savedAt) || Date.now() - savedAt > SESSION_TTL_MS) {
      storage.removeItem(KEY);
      return null;
    }
    return env.state;
  } catch {
    return null;
  }
}

export function clearSession(storage: SessionStorage | null = browserStorage()): void {
  storage?.removeItem(KEY);
}
