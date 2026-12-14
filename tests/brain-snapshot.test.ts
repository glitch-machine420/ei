import { describe, expect, it } from 'vitest';
import { MemoryWorkspace } from '../src/agent/workspace';
import { canonicalJson, sha256Hex } from '../src/brain/hash';
import { exportSnapshot, importSnapshot, readSnapshot, writeSnapshot } from '../src/brain/snapshot';
import { BrainStore, type BrainStorage } from '../src/brain/store';
import type { BrainEvent } from '../src/brain/types';

function memStorage(): BrainStorage {
  const map = new Map<string, string>();
  return { get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) };
}

function seeded(): BrainStore {
  const store = new BrainStore({ storage: memStorage() });
  const a = store.propose({
    kind: 'decision',
    title: 'A',
    text: 'first',
    provenance: { traceIds: ['t1'], evidenceRefs: ['test:x'] },
    createdBy: 'owner',
  });
  if (!a.ok) throw new Error(a.reason);
  store.confirm(a.value.id);
  const b = store.propose({
    kind: 'failure',
    title: 'B',
    text: 'second',
    provenance: { traceIds: ['t2'], evidenceRefs: ['test:y'] },
    createdBy: 'owner',
  });
  if (!b.ok) throw new Error(b.reason);
  return store;
}

describe('sha256 helper', () => {
  it('matches the known digest of the empty string', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('matches the known digest of "abc"', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('canonicalises object key order', () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }));
  });
});

describe('snapshot chain', () => {
  it('round-trips every event', () => {
    const store = seeded();
    const text = exportSnapshot(store.exportEvents(), '2026-01-02T00:00:00Z');
    const back = importSnapshot(text);
    expect(back.ok).toBe(true);
    expect(back.events).toEqual(store.exportEvents());
  });

  it('chains each line to the previous hash', () => {
    const store = seeded();
    const lines = exportSnapshot(store.exportEvents(), '2026-01-02T00:00:00Z').trim().split('\n');
    const parsed = lines.map((l) => JSON.parse(l));
    expect(parsed[0].prev).toBe('genesis');
    expect(parsed[1].prev).toBe(parsed[0].hash);
  });

  it('quarantines a tampered line and keeps the good prefix', () => {
    const store = seeded();
    const lines = exportSnapshot(store.exportEvents(), '2026-01-02T00:00:00Z').trim().split('\n');
    // Tamper with the second event: the first line and its hash are untouched,
    // so the good prefix must survive and only the bad segment is quarantined.
    const tampered = JSON.parse(lines[2]);
    tampered.event.record.title = 'tampered';
    lines[2] = JSON.stringify(tampered);
    const result = importSnapshot(lines.join('\n'));
    expect(result.ok).toBe(false);
    expect(result.quarantined.length).toBeGreaterThan(0);
    expect(result.reason).toMatch(/hash/);
    // Fail-open: the verified prefix still loads.
    expect(result.events).toHaveLength(2);
  });

  it('quarantines everything after a tampered first line rather than trusting it', () => {
    const store = seeded();
    const lines = exportSnapshot(store.exportEvents(), '2026-01-02T00:00:00Z').trim().split('\n');
    const tampered = JSON.parse(lines[0]);
    tampered.event.record.title = 'tampered';
    lines[0] = JSON.stringify(tampered);
    const result = importSnapshot(lines.join('\n'));
    expect(result.ok).toBe(false);
    expect(result.events).toHaveLength(0);
  });

  it('rejects a re-ordered line', () => {
    const store = seeded();
    const lines = exportSnapshot(store.exportEvents(), '2026-01-02T00:00:00Z').trim().split('\n');
    [lines[0], lines[1]] = [lines[1], lines[0]];
    const result = importSnapshot(lines.join('\n'));
    expect(result.ok).toBe(false);
    expect(result.quarantined.length).toBeGreaterThan(0);
  });

  it('writes and reads through the scoped workspace layer', () => {
    const ws = new MemoryWorkspace('/ws');
    const store = seeded();
    const written = writeSnapshot(ws, store.exportEvents(), '2026-01-02T00:00:00Z');
    expect(written.path.startsWith('ei-home/brain/')).toBe(true);
    const back = readSnapshot(ws, written.path);
    expect(back?.ok).toBe(true);
    expect(back?.events).toHaveLength(store.exportEvents().length);
  });

  it('refuses to write outside the workspace root', () => {
    const ws = new MemoryWorkspace('/ws');
    expect(() => ws.write('../escape.jsonl', 'x')).toThrow();
  });

  it('imports into a store and keeps the forget cascade', () => {
    const source = seeded();
    const target = new BrainStore({ storage: memStorage() });
    target.replaceEvents(importSnapshot(exportSnapshot(source.exportEvents(), '2026-01-02T00:00:00Z')).events);
    expect(target.stats().total).toBe(source.stats().total);
    const first = target.records({ includeHistory: true })[0];
    target.remove(first.id);
    expect(target.get(first.id)).toBeUndefined();
  });
});

describe('snapshot import: hostile input', () => {
  it('does not throw on garbage', () => {
    const result = importSnapshot('not json\n{"v":1}\n');
    expect(result.ok).toBe(false);
    expect(result.events).toEqual([]);
  });

  it('ignores a line whose event is missing', () => {
    const body = { v: 1, prev: 'genesis' };
    const hash = sha256Hex(canonicalJson(body));
    const result = importSnapshot(`${JSON.stringify({ ...body, hash })}\n`);
    expect(result.events).toEqual([]);
  });
});

describe('snapshot: event shape', () => {
  it('keeps events as plain JSON', () => {
    const store = seeded();
    const events: BrainEvent[] = store.exportEvents();
    expect(JSON.parse(JSON.stringify(events))).toEqual(events);
  });
});
