import { describe, expect, it } from 'vitest';
import { BrainStore, BRAIN_STORAGE_KEY, type BrainStorage } from '../src/brain/store';

function memStorage(seed: Record<string, string> = {}): BrainStorage {
  const map = new Map(Object.entries(seed));
  return {
    get: (k) => map.get(k) ?? null,
    set: (k, v) => void map.set(k, v),
    remove: (k) => void map.delete(k),
  };
}

const base = {
  kind: 'decision' as const,
  title: 'Use a twin build',
  text: 'The debug build appends .test so it installs beside release.',
  tags: ['build'],
  provenance: { traceIds: ['trace-1'], evidenceRefs: ['commit:29ace51'] },
  createdBy: 'owner' as const,
};

describe('brain store: append-only records', () => {
  it('proposes without activating', () => {
    const store = new BrainStore({ storage: memStorage() });
    const made = store.propose(base);
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(made.value.status).toBe('proposed');
    expect(made.value.id).toMatch(/^dec-\d{4}$/);
    expect(store.active()).toHaveLength(0);
  });

  it('refuses medium confidence without a resolvable evidence ref (G2)', () => {
    const store = new BrainStore({ storage: memStorage() });
    const made = store.propose({ ...base, confidence: 'medium', provenance: { traceIds: ['t1'] } });
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const confirmed = store.confirm(made.value.id);
    expect(confirmed.ok).toBe(false);
    if (!confirmed.ok) expect(confirmed.reason).toMatch(/evidence/);
  });

  it('confirms low confidence without evidence but keeps it flagged unverified', () => {
    const store = new BrainStore({ storage: memStorage() });
    const made = store.propose({ ...base, confidence: 'low', provenance: { traceIds: ['t1'] } });
    if (!made.ok) throw new Error(made.reason);
    const confirmed = store.confirm(made.value.id);
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.value.status).toBe('active');
    expect(confirmed.value.unverified).toBe(true);
  });

  it('supersedes instead of editing, and keeps history readable', () => {
    const store = new BrainStore({ storage: memStorage() });
    const first = store.propose(base);
    if (!first.ok) throw new Error(first.reason);
    store.confirm(first.value.id);
    const next = store.supersede(first.value.id, {
      ...base,
      title: 'Twin build uses a suffix',
      text: 'Same decision, clearer wording.',
    });
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    expect(store.get(first.value.id)?.status).toBe('superseded');
    expect(store.get(next.value.id)?.supersedes).toBe(first.value.id);
    expect(store.records()).toHaveLength(1); // superseded hidden from the live view
    expect(store.records({ includeHistory: true })).toHaveLength(2);
  });

  it('retracts without deleting', () => {
    const store = new BrainStore({ storage: memStorage() });
    const made = store.propose(base);
    if (!made.ok) throw new Error(made.reason);
    store.confirm(made.value.id);
    const retracted = store.retract(made.value.id, 'wrong');
    expect(retracted.ok).toBe(true);
    expect(store.get(made.value.id)?.status).toBe('retracted');
    expect(store.active()).toHaveLength(0);
  });

  it('forgets a record and notifies the cascade listeners', () => {
    const store = new BrainStore({ storage: memStorage() });
    const made = store.propose(base);
    if (!made.ok) throw new Error(made.reason);
    const seen: string[] = [];
    store.onDelete((id) => seen.push(id));
    expect(store.remove(made.value.id).ok).toBe(true);
    expect(store.get(made.value.id)).toBeUndefined();
    expect(seen).toEqual([made.value.id]);
  });

  it('records nothing without consent', () => {
    const store = new BrainStore({ storage: memStorage(), consent: () => 'denied' });
    const made = store.propose(base);
    expect(made.ok).toBe(false);
    expect(store.stats().total).toBe(0);
  });

  it('redacts secrets before they reach the log', () => {
    const storage = memStorage();
    const store = new BrainStore({ storage });
    store.propose({ ...base, text: 'the key was sk-ei-CANARY-0000 and mail a@b.co' });
    const raw = storage.get(BRAIN_STORAGE_KEY) ?? '';
    expect(raw).not.toContain('sk-ei-CANARY-0000');
    expect(raw).not.toContain('a@b.co');
    expect(raw).toContain('[REDACTED]');
  });

  it('never rewrites an event that is already in the log', () => {
    const storage = memStorage();
    const store = new BrainStore({ storage });
    const made = store.propose(base);
    if (!made.ok) throw new Error(made.reason);
    const before = store.exportEvents()[0];
    store.confirm(made.value.id);
    const after = store.exportEvents()[0];
    expect(after).toEqual(before);
    expect(store.exportEvents()).toHaveLength(2);
  });

  it('fails open on a corrupt store', () => {
    const store = new BrainStore({ storage: memStorage({ [BRAIN_STORAGE_KEY]: '{not json' }) });
    expect(store.stats().total).toBe(0);
    expect(store.loadState().corruptReason).toMatch(/unreadable/);
    // Still usable afterwards.
    expect(store.propose(base).ok).toBe(true);
  });

  it('refuses a store written by a newer schema instead of guessing', () => {
    const store = new BrainStore({
      storage: memStorage({ [BRAIN_STORAGE_KEY]: JSON.stringify({ version: 99, events: [] }) }),
    });
    expect(store.stats().total).toBe(0);
    expect(store.loadState().corruptReason).toMatch(/newer/);
  });

  it('drops unreadable events and reports how many', () => {
    const good = { seq: 1, ts: '2026-01-01T00:00:00Z', type: 'propose', record: { id: 'dec-0001' } };
    const store = new BrainStore({
      storage: memStorage({
        [BRAIN_STORAGE_KEY]: JSON.stringify({ version: 1, events: [good, { nope: true }] }),
      }),
    });
    expect(store.loadState().droppedEvents).toBe(1);
  });
});
