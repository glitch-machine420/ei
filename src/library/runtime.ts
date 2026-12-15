/**
 * Library runtime (E4a T1–T3): the app's single store, native fetch pipeline
 * orchestration, deferred WorkManager result draining, and share intake.
 */

import { isAllowedContentType, isLoginUrl } from './fetchguard';
import { LibraryStore, defaultLibraryStorage } from './store';
import { parseHtml, parsePlainText } from './parse';
import { runFetchPipeline, isTlsChainUntrusted, type FetchHopResult, type FetchOutcome, type FetchTransport } from './pipeline';
import { EiLibrary, EiShare } from './native';
import type { LibraryItem } from './types';

let store: LibraryStore | null = null;

export function library(): LibraryStore {
  if (!store) store = new LibraryStore({ storage: defaultLibraryStorage() });
  return store;
}

/** Test seam: drop the singleton so a test starts clean. */
export function resetLibraryForTests(): void {
  store = null;
}

const nativeTransport: FetchTransport = {
  fetchOnce: (opts) => EiLibrary.fetchOnce({ url: opts.url, maxBytes: opts.maxBytes, timeoutMs: opts.timeoutMs }),
};

export function makeTransport(hop: (url: string) => Promise<FetchHopResult>): FetchTransport {
  return {
    fetchOnce: ({ url }) =>
      hop(url).then((r) => ({
        status: r.status ?? 0,
        location: r.location ?? null,
        contentType: r.contentType ?? null,
        body: r.body ?? '',
        bytes: r.bytes ?? 0,
        finalUrl: r.finalUrl ?? url,
        timeout: Boolean(r.timeout),
      })),
  };
}

/** Outcome from a single drained worker result (worker followed redirects natively). */
export function outcomeFromWorkerResult(r: {
  status: number;
  contentType: string | null;
  body: string;
  bytes: number;
  finalUrl: string | null;
  error: string | null;
}): FetchOutcome {
  if (r.error) {
    if (isTlsChainUntrusted(r.error)) {
      return { status: 'failed', reason: 'tls-chain-untrusted', retryable: false, attempts: 1 };
    }
    return { status: 'failed', reason: r.error, retryable: false, attempts: 1 };
  }
  if (r.status === 401 || r.status === 403) return { status: 'private', reason: `login wall (${r.status})`, attempts: 1 };
  if (r.status < 200 || r.status >= 300) {
    return { status: 'failed', reason: `http ${r.status}`, retryable: r.status >= 500 || r.status === 429, attempts: 1 };
  }
  if (!isAllowedContentType(r.contentType)) {
    return { status: 'failed', reason: `content type not allowed: ${r.contentType ?? 'none'}`, retryable: false, attempts: 1 };
  }
  const base = (r.contentType ?? '').split(';')[0].trim().toLowerCase();
  const finalUrl = r.finalUrl ?? '';
  if (base === 'text/plain') {
    return { status: 'indexed', finalUrl, title: null, favicon: null, excerpt: parsePlainText(r.body).excerpt, attempts: 1 };
  }
  const page = parseHtml(r.body, finalUrl || 'https://invalid/');
  return { status: 'indexed', finalUrl, title: page.title, favicon: page.favicon, excerpt: page.excerpt, attempts: 1 };
}

/** Fetches one item through the native pipeline; applies the outcome and schedules retry. */
export async function fetchItem(id: string, transport: FetchTransport = nativeTransport): Promise<FetchOutcome | null> {
  const s = library();
  const item = s.get(id);
  if (!item) return null;
  if (item.fetchStatus === 'private' || item.fetchStatus === 'metadata-only' || s.metadataOnly()) return null;
  s.markFetching(id);
  const outcome = await runFetchPipeline(item.url, { transport }).catch(
    (err): FetchOutcome => {
      const msg = (err as Error)?.message ?? String(err);
      if (isTlsChainUntrusted(msg)) {
        return { status: 'failed', reason: 'tls-chain-untrusted', retryable: false, attempts: 1 };
      }
      return { status: 'failed', reason: `network: ${msg}`, retryable: true, attempts: 1 };
    },
  );
  s.applyFetchOutcome(id, outcome);
  if (outcome.status === 'failed' && outcome.retryable) {
    try {
      await EiLibrary.scheduleFetch({ url: item.url, itemId: id });
      const fresh = s.get(id);
      if (fresh) {
        fresh.retryScheduled = true;
        s.replaceState(s.stateSnapshot());
      }
    } catch {
      /* WorkManager unavailable (browser/test): the item simply stays failed */
    }
  }
  return outcome;
}

/** Drains deferred retries into the store. Call on launch and resume. */
export async function drainScheduledResults(): Promise<number> {
  try {
    const { results } = await EiLibrary.drainResults();
    let applied = 0;
    for (const r of results) {
      if (!r?.itemId) continue;
      const outcome = outcomeFromWorkerResult(r);
      library().applyFetchOutcome(r.itemId, outcome);
      applied += 1;
    }
    return applied;
  } catch {
    return 0;
  }
}

export interface AddAndSaveResult {
  ok: boolean;
  item?: LibraryItem;
  deduped?: boolean;
  reason?: string;
}

/** Saves a link immediately; if it is new and fetchable, starts the native fetch. */
export function saveLink(raw: unknown, opts: { take?: string; folderId?: string; source?: LibraryItem['source'] } = {}): AddAndSaveResult {
  const s = library();
  const res = s.addLink(raw, opts);
  if (!res.ok) return { ok: false, reason: res.reason };
  if (!res.deduped && res.item.fetchStatus === 'pending') {
    void fetchItem(res.item.id);
  }
  return { ok: true, item: res.item, deduped: res.deduped };
}

/** Consumes a pending share and returns its text, if any. */
export async function consumePendingShare(): Promise<string | null> {
  try {
    const { text } = await EiShare.consumePending();
    return typeof text === 'string' && text.trim() ? text : null;
  } catch {
    return null;
  }
}

export function onShare(cb: (text: string) => void): () => void {
  let removed = false;
  const handle = EiShare.addListener('share', (data) => {
    if (typeof data?.text === 'string' && data.text.trim()) cb(data.text);
  });
  void handle;
  return () => {
    if (removed) return;
    removed = true;
    void handle.then((h) => h.remove()).catch(() => undefined);
  };
}

export async function returnToSource(): Promise<void> {
  try {
    await EiShare.returnToSource();
  } catch {
    /* browser/test: nothing to do */
  }
}

export async function exportLibrarySnapshotToWorkspace(workspace: {
  write: (path: string, content: string) => void;
}): Promise<string> {
  const { exportLibrarySnapshot, writeLibrarySnapshot } = await import('./snapshot');
  const state = library().stateSnapshot();
  void exportLibrarySnapshot;
  const out = writeLibrarySnapshot(workspace as never, state, new Date().toISOString());
  return `exported ${state.items.length} item(s) to ${out.path}`;
}

export async function importLibrarySnapshotText(text: string): Promise<string> {
  const { importLibrarySnapshot } = await import('./snapshot');
  const res = importLibrarySnapshot(text);
  if (!res.state) return `import refused: ${res.reason ?? 'no events'}`;
  library().replaceState(res.state);
  return res.ok
    ? `imported ${res.state.items.length} item(s)`
    : `imported ${res.state.items.length} item(s); ${res.quarantined.length} line(s) quarantined (${res.reason})`;
}

export { isLoginUrl };
