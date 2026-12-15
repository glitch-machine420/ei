import { describe, expect, it } from 'vitest';
import { loadSession, saveSession, SESSION_TTL_MS, type SessionStorage } from '../src/agent/session';
import type { RunState } from '../src/agent/types';

/** G1 item 3: session persistence must not store raw task text or secrets,
 * and sessions expire after 7 days (blueprint finding 3). */

function memStorage(): SessionStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function state(task: string): RunState {
  return {
    task,
    mode: 'build',
    phase: 'done',
    statusLine: 'done',
    messages: [{ role: 'assistant', text: 'call me at a@b.com or Bearer abcdefghijklmnop' }],
    writes: [],
    dod: { items: [], passed: false },
  } as unknown as RunState;
}

describe('session redaction + expiry (G1 item 3)', () => {
  it('stored ei-session-v1 contains no raw task text or secrets', () => {
    const storage = memStorage();
    saveSession(state('my secret launch plan sk-live-123456789'), storage);
    const raw = storage.map.get('ei-session-v1') ?? '';
    expect(raw).not.toContain('my secret launch plan');
    expect(raw).not.toContain('sk-live-123456789');
    expect(raw).not.toContain('abcdefghijklmnop');
    expect(raw).not.toContain('a@b.com');
    expect(raw).toContain('[REDACTED]');

    const loaded = loadSession(storage);
    expect(loaded?.task).toBe('');
    expect(loaded?.messages[0].text).toContain('[REDACTED]');
  });

  it('sessions older than 7 days expire on load and are removed', () => {
    const storage = memStorage();
    saveSession(state('fresh task'), storage);
    const env = JSON.parse(storage.map.get('ei-session-v1') ?? '{}') as { savedAt: string };
    env.savedAt = new Date(Date.now() - SESSION_TTL_MS - 1000).toISOString();
    storage.map.set('ei-session-v1', JSON.stringify(env));
    expect(loadSession(storage)).toBeNull();
    expect(storage.map.has('ei-session-v1')).toBe(false);
  });

  it('fresh sessions still load', () => {
    const storage = memStorage();
    saveSession(state('task'), storage);
    expect(loadSession(storage)).not.toBeNull();
  });
});
