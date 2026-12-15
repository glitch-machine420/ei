/**
 * Twin-build seam for the library device proof (E4a).
 *
 * There is no other way to seed the library from outside the WebView without
 * the OS share sheet, or to read the store back deterministically. Behind the
 * compile-time EI_DEBUG flag, listed in docs/ei/RELEASE_GATES.md, and checked
 * by tests/release-hooks.test.ts so it can never reach a release bundle.
 */

import { EI_DEBUG } from '../core/debug';
import {
  drainScheduledResults,
  fetchItem,
  library,
  makeTransport,
  saveLink,
} from './runtime';
import { writeLibrarySnapshot } from './snapshot';
import { EiLibrary } from './native';
import { EiWorkspace } from '../workspace/native';
import type { FetchHopResult } from './pipeline';
import type { Tier } from './types';

export interface LibraryDebugApi {
  reset(): void;
  add(raw: string, opts?: { take?: string; folderId?: string; source?: 'share' | 'paste' | 'manual' }): unknown;
  seed(entries: { url: string; take?: string; folderId?: string }[]): { ids: string[] };
  items(): unknown[];
  folders(): unknown[];
  counts(): { total: number; indexed: number; pending: number; failed: number; private: number; metadataOnly: number };
  setTier(domain: string, tier: Tier): void;
  setMetadataOnly(on: boolean): void;
  /** Applies a fake fetch result through the same pipeline without any network. */
  simulateFetch(id: string, hops: Record<string, FetchHopResult>): Promise<unknown>;
  drain(): Promise<number>;
  exportSnapshot(): Promise<string>;
  importLatestSnapshot(): Promise<string>;
  setLastFolder(id: string): void;
  deleteItem(id: string): boolean;
  addFolder(name: string): string;
  /** Raw native one-hop fetch, used to prove the device-side SSRF guard. */
  fetchHop(url: string): Promise<unknown>;
}

if (EI_DEBUG && typeof window !== 'undefined') {
  const api: LibraryDebugApi = {
    reset() {
      library().replaceState({
        items: [],
        folders: library().folders().filter((f) => f.id === 'fold-0001'),
        meta: { lastFolderId: 'fold-0001', tierMap: {}, metadataOnly: false, schemaVersion: 2 },
      });
    },
    add(raw, opts) {
      const res = saveLink(raw, opts ?? {});
      return { ok: res.ok, id: res.item?.id, deduped: res.deduped, reason: res.reason };
    },
    seed(entries) {
      const ids: string[] = [];
      for (const e of entries) {
        const r = library().addLink(e.url, { take: e.take, folderId: e.folderId, source: 'share' });
        if (r.ok) ids.push(r.item.id);
      }
      return { ids };
    },
    items() {
      return library().items();
    },
    folders() {
      return library().folders();
    },
    counts() {
      const items = library().items();
      return {
        total: items.length,
        indexed: items.filter((i) => i.fetchStatus === 'indexed').length,
        pending: items.filter((i) => i.fetchStatus === 'pending' || i.fetchStatus === 'fetching').length,
        failed: items.filter((i) => i.fetchStatus === 'failed').length,
        private: items.filter((i) => i.fetchStatus === 'private').length,
        metadataOnly: items.filter((i) => i.fetchStatus === 'metadata-only').length,
      };
    },
    setTier(domain, tier) {
      library().setTier(domain, tier);
    },
    setMetadataOnly(on) {
      library().setMetadataOnly(on);
    },
    async simulateFetch(id, hops) {
      const item = library().get(id);
      if (!item) return null;
      const transport = makeTransport(async (url) => {
        const hit = hops[url];
        if (!hit) throw new Error('no fake hop');
        return hit;
      });
      return fetchItem(id, transport);
    },
    async drain() {
      return drainScheduledResults();
    },
    async exportSnapshot() {
      const state = library().stateSnapshot();
      const exportedAt = new Date().toISOString();
      const text = (await import('./snapshot')).exportLibrarySnapshot(state, exportedAt);
      const path = `ei-home/library/snapshot-${Date.parse(exportedAt)}.jsonl`;
      await EiWorkspace.writeText({ path, content: text });
      return `exported ${state.items.length} item(s) to ${path}`;
    },
    async importLatestSnapshot() {
      const listing = await EiWorkspace.list({ path: 'ei-home/library' });
      const files = listing.entries
        .filter((e) => !e.isDirectory && e.name.endsWith('.jsonl'))
        .map((e) => e.name)
        .sort((x, y) => (Number(x.match(/snapshot-(\d+)/)?.[1] ?? 0) || 0) - (Number(y.match(/snapshot-(\d+)/)?.[1] ?? 0) || 0));
      if (!files.length) return 'no snapshot found';
      const path = `ei-home/library/${files[files.length - 1]}`;
      const { text } = await EiWorkspace.readText({ path });
      const { importLibrarySnapshot } = await import('./snapshot');
      const res = importLibrarySnapshot(text);
      if (!res.state) return `import refused: ${res.reason ?? 'no events'}`;
      library().replaceState(res.state);
      return res.ok
        ? `imported ${res.state.items.length} item(s) from ${path}`
        : `imported ${res.state.items.length} item(s); ${res.quarantined.length} quarantined`;
    },
    setLastFolder(id) {
      library().setLastFolder(id);
    },
    deleteItem(id) {
      return Boolean(library().deleteItem(id));
    },
    addFolder(name) {
      const res = library().addFolder(name);
      return res.ok ? res.folder.id : '';
    },
    async fetchHop(url) {
      try {
        const r = await EiLibrary.fetchOnce({ url, maxBytes: 4096, timeoutMs: 3000 });
        return { ok: true, status: r.status, contentType: r.contentType, bytes: r.bytes, body: String(r.body ?? '').slice(0, 80) };
      } catch (err) {
        return { ok: false, message: String((err as Error)?.message ?? err) };
      }
    },
  };
  (window as unknown as Record<string, unknown>).__eiLibrary = api;
}

export { writeLibrarySnapshot };
