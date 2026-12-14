import type { RunState } from './types';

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

export function saveSession(state: RunState, storage: SessionStorage | null = browserStorage()): void {
  if (!storage) return;
  const env: SessionEnvelope = { version: 1, savedAt: new Date().toISOString(), state };
  storage.setItem(KEY, JSON.stringify(env));
}

export function loadSession(storage: SessionStorage | null = browserStorage()): RunState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const env = JSON.parse(raw) as SessionEnvelope;
    if (env.version !== 1 || !env.state) return null;
    return env.state;
  } catch {
    return null;
  }
}

export function clearSession(storage: SessionStorage | null = browserStorage()): void {
  storage?.removeItem(KEY);
}
