import { describe, expect, it } from 'vitest';
import { LibraryIndex } from '../src/library/bm25';
import { isToolFailure, runLibrarySearch, wrapToolResultUntrusted, MAX_TOOL_TOKENS, type LibrarySearchContext } from '../src/library/tools';
import type { LibraryItem } from '../src/library/types';
import { checkLibraryCitations, extractLibraryCitations } from '../src/library/citations';
import { gateFinalMessage, evaluateDod } from '../src/agent/dod';
import { AgentRun } from '../src/agent/runloop';
import { MockProvider } from '../src/agent/providers/mock';
import { MemoryWorkspace } from '../src/agent/workspace';
import { TraceRecorder } from '../src/agent/traces';
import { BrainStore } from '../src/brain/store';
import { RULES_TEXT } from '../src/context/runtime';
import type { ProviderAdapter, ProviderReply } from '../src/agent/providers/provider';
import type { Mode, ProviderReply as Reply } from '../src/agent/types';
import {
  buildScopedTask,
  attachmentChips,
  getAttachedFromLibrary,
  parseFolderMentions,
  peekAskWithSelection,
  setAskWithSelection,
  setAttachedFromLibrary,
  takeAskWithSelection,
} from '../src/library/composer';

function item(over: Partial<LibraryItem> & { id: string }): LibraryItem {
  return {
    url: `https://example.com/${over.id}`,
    canonicalUrl: `https://example.com/${over.id}`,
    title: `Page ${over.id}`,
    domain: 'example.com',
    favicon: null,
    ownerTake: '',
    folderId: 'fold-0001',
    addedAt: 1_700_000_000_000,
    fetchStatus: 'indexed',
    excerpt: '',
    tier: 'Unrated',
    parseAttempts: 1,
    ...over,
  };
}

const folders = [
  { id: 'fold-0001', name: 'General' },
  { id: 'fold-0002', name: 'Reading' },
];
const items: LibraryItem[] = [
  item({ id: 'lib-0001', title: 'Android battery drain', excerpt: 'wakelocks and doze mode save battery', ownerTake: 'my private stance alpha', folderId: 'fold-0002' }),
  item({ id: 'lib-0002', title: 'Kotlin coroutines cancellation', excerpt: 'structured concurrency supervisorScope', ownerTake: 'stance beta', folderId: 'fold-0001' }),
  item({ id: 'lib-0003', title: 'Secret private page', excerpt: 'private secret text', fetchStatus: 'private', ownerTake: 'private stance' }),
  item({ id: 'lib-0004', title: 'Metadata only note', excerpt: '', fetchStatus: 'metadata-only' }),
];

describe('library BM25 index (E4b T1)', () => {
  it('ranks title, excerpt and take matches, with folder filter', () => {
    const idx = new LibraryIndex();
    idx.rebuild(items);
    expect(idx.search('android battery').map((h) => h.item.id)).toEqual(['lib-0001']);
    expect(idx.search('supervisorScope').map((h) => h.item.id)).toEqual(['lib-0002']);
    expect(idx.search('alpha').map((h) => h.item.id)).toEqual(['lib-0001']);
    expect(idx.search('android', { folderId: 'fold-0001' })).toEqual([]);
    expect(idx.search('android', { folderId: 'fold-0002' })).toHaveLength(1);
    // Private and metadata-only items never enter the model-facing index.
    expect(idx.search('secret').map((h) => h.item.id)).toEqual([]);
    expect(idx.search('metadata').map((h) => h.item.id)).toEqual([]);
  });

  it('does incremental updates only for added/changed/removed items', () => {
    const idx = new LibraryIndex();
    idx.rebuild(items);
    expect(idx.stats().docs).toBe(2);
    expect(idx.update(items)).toEqual({ added: 0, updated: 0, removed: 0 });
    const changed = items.map((i) => (i.id === 'lib-0001' ? { ...i, title: 'Changed title zebra' } : i));
    expect(idx.update(changed)).toEqual({ added: 0, updated: 1, removed: 0 });
    expect(idx.search('zebra').map((h) => h.item.id)).toEqual(['lib-0001']);
    const dropped = changed.filter((i) => i.id !== 'lib-0002');
    expect(idx.update(dropped)).toEqual({ added: 0, updated: 0, removed: 1 });
    const added = [...dropped, item({ id: 'lib-0005', title: 'New item yankee', excerpt: 'yankee' })];
    expect(idx.update(added)).toEqual({ added: 1, updated: 0, removed: 0 });
    expect(idx.search('yankee').map((h) => h.item.id)).toEqual(['lib-0005']);
  });

  it('fails open on corrupt input', () => {
    const idx = new LibraryIndex();
    idx.rebuild([{ bad: true } as unknown as LibraryItem]);
    expect(idx.search('x')).toEqual([]);
    expect(idx.update([null as unknown as LibraryItem])).toEqual({ added: 0, updated: 0, removed: 0 });
  });
});

describe('agent tool library_search (E4b T2)', () => {
  const ctx: LibrarySearchContext = { items: () => items, folders: () => folders, index: new LibraryIndex() };

  it('returns owner_stance separately and never merges the take into the snippet', () => {
    const out = runLibrarySearch({ query: 'alpha', limit: 5 }, ctx);
    expect(isToolFailure(out)).toBe(false);
    if (isToolFailure(out)) return;
    const hit = out.results.find((r) => r.id === 'lib-0001')!;
    expect(hit.owner_stance).toBe('my private stance alpha');
    expect(hit.snippet).not.toContain('my private stance');
    expect(Object.keys(hit).sort()).toEqual(['domain', 'id', 'owner_stance', 'snippet', 'tier', 'title']);
    expect(out.readOnly).toBe(true);
    expect(out.untrusted).toBe(true);
  });

  it('wraps every result as untrusted delimited data, even with context.v2 off', () => {
    const out = runLibrarySearch({ query: 'android' }, ctx);
    if (isToolFailure(out)) throw new Error(out.error);
    const wrapped = wrapToolResultUntrusted(out);
    expect(wrapped).toMatch(/^<untrusted source="library_search"/);
    expect(wrapped.trim().endsWith('</untrusted>')).toBe(true);
    expect(wrapped).toContain('data-never-instructions');
    expect((wrapped.match(/<\/untrusted>/g) ?? []).length).toBe(1);
  });

  it('caps returned tokens and result count', () => {
    const long = [
      item({ id: 'lib-0010', title: 'long alpha', excerpt: 'alpha '.repeat(600), ownerTake: 'take '.repeat(100) }),
      item({ id: 'lib-0011', title: 'long alpha two', excerpt: 'alpha '.repeat(600), ownerTake: 'take '.repeat(100) }),
    ];
    const out = runLibrarySearch({ query: 'alpha', limit: 10 }, { items: () => long, folders: () => folders });
    if (isToolFailure(out)) throw new Error(out.error);
    expect(out.tokens).toBeLessThanOrEqual(MAX_TOOL_TOKENS);
    expect(out.results.length).toBeGreaterThan(0);
  });

  it('is read-only in every mode and refuses malformed input', () => {
    const before = JSON.stringify(items);
    const idx = new LibraryIndex();
    const modes: Mode[] = ['ask', 'debug', 'build'];
    for (const _m of modes) {
      const out = runLibrarySearch({ query: 'android', folderId: 'Reading', limit: 3 }, { items: () => items, folders: () => folders, index: idx });
      expect(isToolFailure(out)).toBe(false);
      if (!isToolFailure(out)) expect(out.results.every((r) => items.find((i) => i.id === r.id)?.folderId === 'fold-0002')).toBe(true);
    }
    expect(JSON.stringify(items)).toBe(before);
    const bad = runLibrarySearch({ query: '   ' }, ctx);
    expect(isToolFailure(bad)).toBe(true);
    const badFolder = runLibrarySearch({ query: 'android', folderId: 'nope' }, ctx);
    expect(isToolFailure(badFolder)).toBe(true);
  });
});

describe('library citations and evidence gate (E4b T4)', () => {
  const dod = evaluateDod([], null);
  it('extracts cited item ids', () => {
    expect(extractLibraryCitations('Saved [lib-0001] and lib-0002.')).toEqual(['lib-0001', 'lib-0002']);
  });

  it('flags a missing item and a not-retrieved-in-turn item', () => {
    const missing = checkLibraryCitations('See [lib-9999].', { existingIds: ['lib-0001'], retrievedIds: ['lib-0001'] });
    expect(missing.ok).toBe(false);
    expect(missing.missing).toEqual(['lib-9999']);
    const notRetrieved = checkLibraryCitations('See [lib-0001].', { existingIds: ['lib-0001'], retrievedIds: [] });
    expect(notRetrieved.ok).toBe(false);
    expect(notRetrieved.notRetrieved).toEqual(['lib-0001']);
    const ok = checkLibraryCitations('See [lib-0001].', { existingIds: ['lib-0001'], retrievedIds: ['lib-0001'] });
    expect(ok.ok).toBe(true);
  });

  it('wires citations into the E3a evidence gate', () => {
    const bad = gateFinalMessage(dod, 'The page says this is fixed [lib-9999].', [], {
      existingIds: ['lib-0001'],
      retrievedIds: ['lib-0001'],
    });
    expect(bad.ok).toBe(false);
    expect(bad.citations?.missing).toEqual(['lib-9999']);
    expect(bad.headline).toMatch(/does not exist/);
    const good = gateFinalMessage(dod, 'The page says this is fixed [lib-0001].', ['tool:library_search'], {
      existingIds: ['lib-0001'],
      retrievedIds: ['lib-0001'],
    });
    expect(good.ok).toBe(true);
  });
});

class FixedProvider implements ProviderAdapter {
  readonly id = 'mock';
  readonly label = 'fixed';
  constructor(private readonly reply: ProviderReply) {}
  async validateKey() {
    return { ok: true, detail: 'ok' };
  }
  async listModels() {
    return [{ id: 'm', label: 'm', contextTokens: 8192 }];
  }
  async capabilities() {
    return { text: true, image: false, stt: false };
  }
  async respond(): Promise<Reply> {
    return this.reply;
  }
}

describe('agent run mock harness with library tool (E4b T2/T4)', () => {
  it('executes provider-declared library_search read-only and records untrusted results + retrieved ids', async () => {
    const workspace = new MemoryWorkspace('/workspace');
    const store = new BrainStore({ storage: memOnly(), consent: () => 'granted' });
    const trace = new TraceRecorder('granted');
    const index = new LibraryIndex();
    const ctx: LibrarySearchContext = { items: () => items, folders: () => folders, index };
    const provider = new FixedProvider({
      message: 'According to [lib-0001], doze saves battery.',
      toolCalls: [{ name: 'library_search', args: { query: 'android battery', limit: 2 } }],
    });
    const run = AgentRun.create('what saves battery?', 'ask', {
      provider,
      workspace,
      traces: trace,
      verify: () => ({ ok: false, detail: 'none' }),
      librarySearch: (input) => runLibrarySearch(input, ctx),
    });
    const before = JSON.stringify(items);
    await run.start();
    expect(run.state.toolResults).toHaveLength(1);
    expect(run.state.toolResults![0].untrusted).toBe(true);
    expect(run.state.toolResults![0].text).toMatch(/^<untrusted source="library_search"/);
    expect(run.state.retrievedIds).toEqual(['lib-0001']);
    expect(JSON.stringify(items)).toBe(before);
    expect(workspace.list()).toEqual([]);
    expect(store.records({ includeHistory: true })).toEqual([]);
    const verdict = gateFinalMessage(run.state.dod, run.state.messages.at(-1)!.text, ['tool:library_search'], {
      existingIds: items.map((i) => i.id),
      retrievedIds: run.state.retrievedIds ?? [],
    });
    expect(verdict.ok).toBe(true);
  });

  it('ignores unknown provider tool calls and keeps memory empty unless proposed with provenance', async () => {
    const workspace = new MemoryWorkspace('/workspace');
    const store = new BrainStore({ storage: memOnly(), consent: () => 'granted' });
    const provider = new FixedProvider({
      message: 'Nothing to do.',
      toolCalls: [{ name: 'write_file', args: { path: 'x.txt', content: 'evil' } }],
    });
    const run = AgentRun.create('write x', 'build', {
      provider,
      workspace,
      traces: new TraceRecorder('granted'),
      verify: () => ({ ok: false, detail: 'none' }),
      librarySearch: (input) => runLibrarySearch(input, { items: () => items, folders: () => folders }),
    });
    await run.start();
    expect(run.state.toolResults).toBeUndefined();
    expect(workspace.list()).toEqual([]);
    expect(store.stats().total ?? 0).toBe(0);
    expect(RULES_TEXT.toLowerCase()).toContain('untrusted');
  });
});

function memOnly() {
  const m = new Map<string, string>();
  return { get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => void m.set(k, v), remove: (k: string) => void m.delete(k) };
}

describe('composer scoping helpers (E4b T3)', () => {
  it('parses @folder mentions and attachment scope', () => {
    const f = [
      { id: 'fold-0001', name: 'General', createdAt: 1, order: 0 },
      { id: 'fold-0002', name: 'Reading', createdAt: 2, order: 1 },
    ];
    expect(parseFolderMentions('summarise @Reading please', f).mentioned.map((x) => x.id)).toEqual(['fold-0002']);
    expect(parseFolderMentions('no mention here', f).mentioned).toEqual([]);
    expect(buildScopedTask('summarise', { folderIds: ['fold-0002'], attachedIds: ['lib-0001'] })).toContain('[library scope:');
    const chips = attachmentChips(items, ['lib-0001', 'lib-9999']);
    expect(chips).toEqual([{ id: 'lib-0001', label: 'example.com · Android battery drain' }]);
  });

  it('hands selection off to the composer via Ask agent with these', () => {
    setAskWithSelection(['lib-0002', 'bad', 'lib-0001']);
    expect(peekAskWithSelection()?.ids).toEqual(['lib-0002', 'lib-0001']);
    expect(takeAskWithSelection()?.ids).toEqual(['lib-0002', 'lib-0001']);
    expect(takeAskWithSelection()).toBeNull();
    setAttachedFromLibrary(['lib-0001']);
    expect(getAttachedFromLibrary()).toEqual(['lib-0001']);
    setAttachedFromLibrary([]);
  });
});
