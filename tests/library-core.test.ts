import { describe, expect, it } from 'vitest';
import { parseLink } from '../src/library/canonical';
import { LibraryStore, type LibraryStorage } from '../src/library/store';
import {
  exportLibrarySnapshot,
  importLibrarySnapshot,
  LIBRARY_SNAPSHOT_DIR,
  writeLibrarySnapshot,
} from '../src/library/snapshot';
import { MemoryWorkspace } from '../src/agent/workspace';
import { GENERAL_FOLDER_ID } from '../src/library/types';

export function memStorage(): LibraryStorage {
  const map = new Map<string, string>();
  return { get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) };
}

function fixedNow(start = 1_700_000_000_000) {
  let t = start;
  return () => new Date((t += 1000));
}

describe('library canonical URL + dedupe', () => {
  it('strips tracking params, fragment, trailing slash and sorts query', () => {
    const r = parseLink('https://Example.com/a/b/?utm_source=x&b=2&a=1&fbclid=z&gclid=q#frag');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.canonicalUrl).toBe('https://example.com/a/b?a=1&b=2');
    expect(r.value.domain).toBe('example.com');
  });

  it('treats two URLs differing only by tracking params as the same item', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const a = store.addLink('https://example.com/post?utm_medium=share');
    const b = store.addLink('https://example.com/post?fbclid=1#top');
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(b.deduped).toBe(true);
    expect(b.item.id).toBe(a.item.id);
    expect(store.items()).toHaveLength(1);
    expect(b.item.canonicalUrl).toBe('https://example.com/post');
  });

  it('merges a take into an existing item without duplicating', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const a = store.addLink('https://example.com/x', { source: 'share' });
    expect(a.ok).toBe(true);
    const b = store.addLink('https://example.com/x', { take: 'my note' });
    expect(b.ok && b.deduped).toBe(true);
    if (b.ok) expect(b.item.ownerTake).toBe('my note');
    expect(store.items()).toHaveLength(1);
  });

  it('defaults to General and saves to the last-used folder', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const f = store.addFolder('Research');
    expect(f.ok).toBe(true);
    if (!f.ok) return;
    store.moveItem(store.addLink('https://a.example/1').ok ? 'lib-0001' : '', f.folder.id);
    const next = store.addLink('https://b.example/2');
    expect(next.ok && next.item.folderId).toBe(f.folder.id);
    expect(store.folders()[0].id).toBe(GENERAL_FOLDER_ID);
    expect(store.folders()[0].name).toBe('General');
  });
});

describe('library credential redaction', () => {
  it('redacts credential-like params before storing and marks private', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const r = store.addLink('https://example.com/callback?token=supersecret123&key=abc&page=2');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.item.privateReason).toBe('credential-looking url');
    expect(r.item.fetchStatus).toBe('private');
    expect(r.item.url).not.toContain('supersecret123');
    expect(r.item.url).not.toContain('abc');
    expect(r.item.url).toContain('REDACTED');
    expect(r.item.url).toContain('page=2');
  });

  it('strips userinfo and marks it private', () => {
    const r = parseLink('https://user:pass@example.com/x');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.credentialLooking).toBe(true);
    expect(r.value.url).not.toContain('pass');
  });
});

describe('library store migrations and undo', () => {
  it('migrates an old/unversioned store and keeps items', () => {
    const storage = memStorage();
    storage.set(
      'ei.library.v1',
      JSON.stringify({ version: 0, state: { items: [{ id: 'lib-0001', canonicalUrl: 'https://a.example/', url: 'https://a.example/', domain: 'a.example', addedAt: 5 }] } }),
    );
    const store = new LibraryStore({ storage, now: fixedNow() });
    const items = store.items();
    expect(items).toHaveLength(1);
    expect(items[0].ownerTake).toBe('');
    expect(items[0].folderId).toBe(GENERAL_FOLDER_ID);
    expect(items[0].fetchStatus).toBe('pending');
    expect(JSON.parse(storage.get('ei.library.v1')!).version).toBe(2);
  });

  it('delete + restore keeps the same id and folder', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const f = store.addFolder('Keep');
    if (!f.ok) return;
    const added = store.addLink('https://a.example/x', { folderId: f.folder.id });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const removed = store.deleteItem(added.item.id);
    expect(removed).not.toBeNull();
    expect(store.items()).toHaveLength(0);
    expect(store.restoreItem(removed!)).toBe(true);
    expect(store.get(added.item.id)?.folderId).toBe(f.folder.id);
  });

  it('tracks editable domain tiers and metadata-only setting', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const r = store.addLink('https://unknown.example/x');
    expect(r.ok && r.item.tier).toBe('Unrated');
    store.setTier('unknown.example', 'Primary');
    expect(store.get('lib-0001')?.tier).toBe('Primary');
    store.setMetadataOnly(true);
    const m = store.addLink('https://other.example/y');
    expect(m.ok && m.item.fetchStatus).toBe('metadata-only');
  });

  it('fails open on corrupt storage', () => {
    const storage = memStorage();
    storage.set('ei.library.v1', '{not json');
    const store = new LibraryStore({ storage, now: fixedNow() });
    expect(store.items()).toHaveLength(0);
    expect(store.folders()).toHaveLength(1);
    expect(store.loadStateReason()).toContain('unreadable');
  });
});

describe('library snapshot (E3 hash chain reuse)', () => {
  it('round-trips items, folders and settings through ei-home/library', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    const f = store.addFolder('Research');
    if (f.ok) store.addLink('https://example.com/a', { take: 'note', folderId: f.folder.id });
    store.addLink('https://example.com/b?token=secretvalue');
    const state = store.stateSnapshot();
    const ws = new MemoryWorkspace('/root');
    const out = writeLibrarySnapshot(ws, state, '2026-12-15T00:00:00.000Z');
    expect(out.path.startsWith(`${LIBRARY_SNAPSHOT_DIR}/snapshot-`)).toBe(true);
    const text = ws.read(out.path)!;
    expect(text).not.toContain('secretvalue');
    const imported = importLibrarySnapshot(text);
    expect(imported.ok).toBe(true);
    expect(imported.state!.items).toHaveLength(2);
    expect(imported.state!.folders.some((x) => x.name === 'Research')).toBe(true);
    expect(imported.state!.items.find((i) => i.canvas === undefined && i.domain === 'example.com')?.excerpt).toBe('');
  });

  it('quarantines a tampered line and fails open to the good prefix', () => {
    const store = new LibraryStore({ storage: memStorage(), now: fixedNow() });
    store.addLink('https://a.example/1');
    store.addLink('https://b.example/2');
    store.addLink('https://c.example/3');
    const text = exportLibrarySnapshot(store.stateSnapshot(), '2026-12-15T00:00:00.000Z');
    const lines = text.split('\n');
    lines[1] = lines[1].replace('b.example', 'evil.example');
    const tampered = lines.join('\n');
    const imported = importLibrarySnapshot(tampered);
    expect(imported.ok).toBe(false);
    expect(imported.quarantined.length).toBeGreaterThan(0);
    expect(imported.state).not.toBeNull();
    // Good prefix line 0 survived; tampered line and its dependants were quarantined.
    expect(imported.state!.items.some((i) => i.domain === 'a.example')).toBe(true);
    expect(imported.state!.items.some((i) => i.domain === 'evil.example')).toBe(false);
  });
});
