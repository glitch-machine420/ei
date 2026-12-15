/**
 * Library store (E4a T1) — items + folders with additive migrations, canonical
 * dedupe, credential redaction, undo support and fetch status transitions.
 *
 * Persisted through a storage shim (localStorage in the app, memory in node
 * tests). Loading is fail-open: unreadable/corrupt JSON yields a fresh store
 * with General and records why, never throws.
 */

import { redactString } from '../agent/traces';
import { parseLink } from './canonical';
import type { FetchOutcome } from './pipeline';
import {
  GENERAL_FOLDER_ID,
  LIBRARY_SCHEMA_VERSION,
  type FetchStatus,
  type LibraryFolder,
  type LibraryItem,
  type LibraryMeta,
  type LibraryState,
  type Tier,
} from './types';

export const LIBRARY_STORAGE_KEY = 'ei.library.v1';

export interface LibraryStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export function defaultLibraryStorage(): LibraryStorage {
  const mem = new Map<string, string>();
  return {
    get(key) {
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
      return mem.get(key) ?? null;
    },
    set(key, value) {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      else mem.set(key, value);
    },
    remove(key) {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      else mem.delete(key);
    },
  };
}

export const DEFAULT_TIER_MAP: Record<string, Tier> = {
  'wikipedia.org': 'Established',
  'github.com': 'Established',
  'arxiv.org': 'Primary',
  'x.com': 'Social',
  'twitter.com': 'Social',
};

export function defaultFolders(now = Date.now()): LibraryFolder[] {
  return [{ id: GENERAL_FOLDER_ID, name: 'General', createdAt: now, order: 0 }];
}

function defaultMeta(): LibraryMeta {
  return {
    lastFolderId: GENERAL_FOLDER_ID,
    tierMap: { ...DEFAULT_TIER_MAP },
    metadataOnly: false,
    schemaVersion: LIBRARY_SCHEMA_VERSION,
  };
}

export function normalizeState(input: Partial<LibraryState> | null | undefined, now = Date.now()): LibraryState {
  const raw = input ?? {};
  let folders = Array.isArray(raw.folders) ? raw.folders.filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string') : [];
  if (!folders.some((f) => f.id === GENERAL_FOLDER_ID)) {
    folders = [{ id: GENERAL_FOLDER_ID, name: 'General', createdAt: now, order: 0 }, ...folders];
  }
  folders = folders.map((f, i) => ({
    id: f.id,
    name: f.name,
    createdAt: typeof f.createdAt === 'number' ? f.createdAt : now,
    order: typeof f.order === 'number' ? f.order : i,
  }));
  const folderIds = new Set(folders.map((f) => f.id));
  const metaIn = (raw.meta ?? {}) as Partial<LibraryMeta>;
  const tierMap: Record<string, Tier> = {
    ...DEFAULT_TIER_MAP,
    ...(metaIn.tierMap && typeof metaIn.tierMap === 'object' ? metaIn.tierMap : {}),
  };
  const meta: LibraryMeta = {
    lastFolderId:
      typeof metaIn.lastFolderId === 'string' && folderIds.has(metaIn.lastFolderId)
        ? metaIn.lastFolderId
        : GENERAL_FOLDER_ID,
    tierMap,
    metadataOnly: Boolean(metaIn.metadataOnly),
    schemaVersion: LIBRARY_SCHEMA_VERSION,
  };
  const items: LibraryItem[] = (Array.isArray(raw.items) ? raw.items : [])
    .filter((it): it is LibraryItem => Boolean(it && typeof it.id === 'string' && typeof it.canonicalUrl === 'string'))
    .map((it) => {
      const status: FetchStatus = (
        ['pending', 'fetching', 'indexed', 'failed', 'metadata-only', 'private'] as FetchStatus[]
      ).includes(it.fetchStatus)
        ? it.fetchStatus
        : 'pending';
      const domain = typeof it.domain === 'string' ? it.domain : '';
      return {
        id: it.id,
        url: typeof it.url === 'string' ? it.url : it.canonicalUrl,
        canonicalUrl: it.canonicalUrl,
        title: typeof it.title === 'string' ? it.title : null,
        domain,
        favicon: typeof it.favicon === 'string' ? it.favicon : null,
        ownerTake: typeof it.ownerTake === 'string' ? it.ownerTake : '',
        folderId: folderIds.has(it.folderId) ? it.folderId : GENERAL_FOLDER_ID,
        addedAt: typeof it.addedAt === 'number' ? it.addedAt : now,
        fetchStatus: status,
        excerpt: typeof it.excerpt === 'string' ? it.excerpt : '',
        tier: tierMap[domain] ?? (it.tier === 'Primary' || it.tier === 'Established' || it.tier === 'Social' ? it.tier : 'Unrated'),
        parseAttempts: typeof it.parseAttempts === 'number' ? it.parseAttempts : 0,
        privateReason: typeof it.privateReason === 'string' ? it.privateReason : undefined,
        error: typeof it.error === 'string' ? it.error : undefined,
        fetchedAt: typeof it.fetchedAt === 'number' ? it.fetchedAt : undefined,
        source: it.source,
        retryScheduled: Boolean(it.retryScheduled),
      };
    });
  return { items, folders, meta };
}

export interface AddLinkOptions {
  take?: string;
  folderId?: string;
  source?: LibraryItem['source'];
}

export type AddLinkResult =
  | { ok: true; item: LibraryItem; deduped: boolean }
  | { ok: false; reason: string };

export class LibraryStore {
  private state: LibraryState;
  private readonly storage: LibraryStorage;
  private readonly now: () => Date;
  private loadReason: string | null = null;
  private readonly listeners = new Set<() => void>();

  /**
   * G3: synchronous change notification. Fires once per mutation (every
   * mutating method ends in persist(), which notifies after writing).
   * Subscriber errors are isolated: a throwing listener never reaches
   * store internals or other listeners.
   */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of [...this.listeners]) {
      try {
        fn();
      } catch {
        /* isolate subscriber errors from the store */
      }
    }
  }

  constructor(opts: { storage?: LibraryStorage; now?: () => Date } = {}) {
    this.storage = opts.storage ?? defaultLibraryStorage();
    this.now = opts.now ?? (() => new Date());
    this.state = { items: [], folders: defaultFolders(this.now().getTime()), meta: defaultMeta() };
    this.load();
  }

  private load(): void {
    const raw = this.storage.get(LIBRARY_STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { version?: number; state?: Partial<LibraryState> };
      const version = typeof parsed.version === 'number' ? parsed.version : 0;
      if (version > LIBRARY_SCHEMA_VERSION) {
        this.loadReason = `library schema v${version} is newer than this build; library left empty`;
        return;
      }
      const migrated = parsed.state ?? (parsed as unknown as Partial<LibraryState>);
      this.state = normalizeState(migrated, this.now().getTime());
      if (version < LIBRARY_SCHEMA_VERSION) this.persist();
    } catch (err) {
      this.state = { items: [], folders: defaultFolders(this.now().getTime()), meta: defaultMeta() };
      this.loadReason = `library unreadable: ${(err as Error).message}`;
    }
  }

  private persist(): void {
    try {
      this.storage.set(
        LIBRARY_STORAGE_KEY,
        JSON.stringify({ version: LIBRARY_SCHEMA_VERSION, state: this.state }),
      );
    } catch {
      /* quota/full storage must not crash the library UI */
    }
    this.notify();
  }

  loadStateReason(): string | null {
    return this.loadReason;
  }

  stateSnapshot(): LibraryState {
    return JSON.parse(JSON.stringify(this.state)) as LibraryState;
  }

  replaceState(state: LibraryState): void {
    this.state = normalizeState(state, this.now().getTime());
    this.persist();
  }

  // -------------------------------------------------------------- folders

  folders(): LibraryFolder[] {
    return [...this.state.folders].sort((a, b) => a.order - b.order);
  }

  folder(id: string): LibraryFolder | undefined {
    return this.state.folders.find((f) => f.id === id);
  }

  addFolder(name: string): { ok: true; folder: LibraryFolder } | { ok: false; reason: string } {
    const clean = String(name ?? '').trim().slice(0, 60);
    if (!clean) return { ok: false, reason: 'folder needs a name' };
    if (this.state.folders.some((f) => f.name.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, reason: 'a folder with that name already exists' };
    }
    const nums = this.state.folders.map((f) => Number(f.id.split('-')[1]) || 0);
    const id = `fold-${String(Math.max(0, ...nums) + 1).padStart(4, '0')}`;
    const folder: LibraryFolder = {
      id,
      name: clean,
      createdAt: this.now().getTime(),
      order: this.state.folders.length,
    };
    this.state.folders.push(folder);
    this.persist();
    return { ok: true, folder };
  }

  deleteFolder(id: string): { ok: boolean; reason?: string } {
    if (id === GENERAL_FOLDER_ID) return { ok: false, reason: 'General cannot be deleted' };
    if (!this.folder(id)) return { ok: false, reason: 'no such folder' };
    this.state.folders = this.state.folders.filter((f) => f.id !== id);
    for (const item of this.state.items) if (item.folderId === id) item.folderId = GENERAL_FOLDER_ID;
    if (this.state.meta.lastFolderId === id) this.state.meta.lastFolderId = GENERAL_FOLDER_ID;
    this.persist();
    return { ok: true };
  }

  // ---------------------------------------------------------------- items

  items(opts: { folderId?: string | null; status?: FetchStatus[] } = {}): LibraryItem[] {
    return this.state.items
      .filter((it) => {
        if (opts.folderId && opts.folderId !== 'all' && it.folderId !== opts.folderId) return false;
        if (opts.status && !opts.status.includes(it.fetchStatus)) return false;
        return true;
      })
      .sort((a, b) => b.addedAt - a.addedAt);
  }

  get(id: string): LibraryItem | undefined {
    return this.state.items.find((it) => it.id === id);
  }

  findByCanonical(canonicalUrl: string): LibraryItem | undefined {
    return this.state.items.find((it) => it.canonicalUrl === canonicalUrl);
  }

  tierFor(domain: string): Tier {
    return this.state.meta.tierMap[domain] ?? 'Unrated';
  }

  setTier(domain: string, tier: Tier): void {
    const d = domain.toLowerCase().replace(/^www\./, '');
    if (!d) return;
    this.state.meta.tierMap[d] = tier;
    for (const item of this.state.items) if (item.domain === d) item.tier = tier;
    this.persist();
  }

  tierMap(): Record<string, Tier> {
    return { ...this.state.meta.tierMap };
  }

  metadataOnly(): boolean {
    return this.state.meta.metadataOnly;
  }

  setMetadataOnly(on: boolean): void {
    this.state.meta.metadataOnly = Boolean(on);
    if (on) {
      for (const item of this.state.items) {
        if (item.fetchStatus === 'pending') item.fetchStatus = 'metadata-only';
      }
    }
    this.persist();
  }

  lastFolderId(): string {
    return this.state.meta.lastFolderId;
  }

  setLastFolder(id: string): boolean {
    if (!this.folder(id)) return false;
    this.state.meta.lastFolderId = id;
    this.persist();
    return true;
  }

  /**
   * Saves a link immediately into the target (or last-used) folder. Duplicate
   * canonical URLs merge into the existing item; malformed/non-http(s) input is
   * refused without storing anything. Credential-looking URLs are stored private.
   */
  addLink(raw: unknown, opts: AddLinkOptions = {}): AddLinkResult {
    const parsed = parseLink(raw);
    if (!parsed.ok) return { ok: false, reason: parsed.reason };
    const link = parsed.value;
    const existing = this.findByCanonical(link.canonicalUrl);
    if (existing) {
      if (opts.take && opts.take.trim() && !existing.ownerTake) {
        existing.ownerTake = redactString(opts.take.trim()).slice(0, 2000);
      }
      if (opts.folderId && this.folder(opts.folderId)) {
        existing.folderId = opts.folderId;
        this.state.meta.lastFolderId = opts.folderId;
      }
      this.persist();
      return { ok: true, item: existing, deduped: true };
    }
    const folderId = opts.folderId && this.folder(opts.folderId) ? opts.folderId : this.state.meta.lastFolderId;
    const nums = this.state.items.map((it) => Number(it.id.split('-')[1]) || 0);
    const id = `lib-${String(Math.max(0, ...nums) + 1).padStart(4, '0')}`;
    const status: FetchStatus = link.credentialLooking
      ? 'private'
      : this.state.meta.metadataOnly
        ? 'metadata-only'
        : 'pending';
    const item: LibraryItem = {
      id,
      url: link.url,
      canonicalUrl: link.canonicalUrl,
      title: null,
      domain: link.domain,
      favicon: null,
      ownerTake: opts.take ? redactString(opts.take.trim()).slice(0, 2000) : '',
      folderId,
      addedAt: this.now().getTime(),
      fetchStatus: status,
      excerpt: '',
      tier: this.tierFor(link.domain),
      parseAttempts: 0,
      privateReason: link.credentialLooking ? 'credential-looking url' : undefined,
      source: opts.source ?? 'paste',
    };
    this.state.items.push(item);
    this.state.meta.lastFolderId = folderId;
    this.persist();
    return { ok: true, item, deduped: false };
  }

  setTake(id: string, take: string): boolean {
    const item = this.get(id);
    if (!item) return false;
    item.ownerTake = redactString(String(take ?? '').trim()).slice(0, 2000);
    this.persist();
    return true;
  }

  moveItem(id: string, folderId: string): boolean {
    const item = this.get(id);
    if (!item || !this.folder(folderId)) return false;
    item.folderId = folderId;
    this.state.meta.lastFolderId = folderId;
    this.persist();
    return true;
  }

  deleteItem(id: string): LibraryItem | null {
    const idx = this.state.items.findIndex((it) => it.id === id);
    if (idx < 0) return null;
    const [removed] = this.state.items.splice(idx, 1);
    this.persist();
    return removed;
  }

  /** Undo support: reinsert a deleted item with its original id/folder. */
  restoreItem(item: LibraryItem): boolean {
    if (this.get(item.id)) return false;
    const folderId = this.folder(item.folderId) ? item.folderId : GENERAL_FOLDER_ID;
    this.state.items.push({ ...item, folderId });
    this.persist();
    return true;
  }

  markFetching(id: string): void {
    const item = this.get(id);
    if (!item) return;
    item.fetchStatus = 'fetching';
    item.error = undefined;
    this.persist();
  }

  applyFetchOutcome(id: string, outcome: FetchOutcome, nowMs = this.now().getTime()): void {
    const item = this.get(id);
    if (!item) return;
    item.parseAttempts = Math.max(item.parseAttempts, outcome.attempts);
    item.fetchedAt = nowMs;
    if (outcome.status === 'indexed') {
      item.fetchStatus = 'indexed';
      item.title = outcome.title ? redactString(outcome.title) : null;
      item.favicon = outcome.favicon;
      item.excerpt = redactString(outcome.excerpt).slice(0, 8000);
      item.error = undefined;
      item.privateReason = undefined;
      item.retryScheduled = false;
    } else if (outcome.status === 'private') {
      item.fetchStatus = 'private';
      item.privateReason = outcome.reason;
      item.excerpt = '';
      item.title = null;
      item.error = undefined;
      item.retryScheduled = false;
    } else if (outcome.status === 'metadata-only') {
      item.fetchStatus = 'metadata-only';
      item.error = undefined;
      item.retryScheduled = false;
    } else {
      item.fetchStatus = 'failed';
      item.error = outcome.reason;
      item.retryScheduled = Boolean(outcome.retryable);
    }
    this.persist();
  }
}

export function openLibrary(opts: { storage?: LibraryStorage; now?: () => Date } = {}): LibraryStore {
  return new LibraryStore(opts);
}
