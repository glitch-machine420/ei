/**
 * Library search index (E4b T1) — BM25 over title, excerpt and owner take,
 * with folder filtering, incremental rebuild and fail-open behaviour.
 *
 * The take is indexed (so the owner can find their own note) but the search
 * result keeps the snippet (page excerpt) and owner_stance (take) as separate
 * fields; the take is never mixed into the snippet.
 */

import { tokenize } from '../brain/retrieve';
import type { LibraryFolder, LibraryItem } from './types';

export interface LibraryHit {
  item: LibraryItem;
  score: number;
  /** Plain-text excerpt around the matched terms. Never contains the take. */
  snippet: string;
  /** The owner's take, kept separate from the snippet. */
  owner_stance: string;
  matched: string[];
}

export interface LibrarySearchOptions {
  folderId?: string | null;
  limit?: number;
}

interface IndexedDoc {
  item: LibraryItem;
  fingerprint: string;
  tf: Map<string, number>;
  titleTf: Map<string, number>;
  takeTf: Map<string, number>;
  length: number;
}

const K1 = 1.2;
const B = 0.75;
const TITLE_WEIGHT = 2.2;
const TAKE_WEIGHT = 1.3;
const SNIPPET_CHARS = 240;

function fingerprintOf(item: LibraryItem): string {
  return [
    item.id,
    item.title ?? '',
    item.domain,
    item.excerpt,
    item.ownerTake,
    item.folderId,
    item.tier,
    item.fetchStatus,
  ].join('\u0001');
}

function countTokens(text: string): { tf: Map<string, number>; length: number } {
  const tokens = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { tf, length: tokens.length };
}

function indexItem(item: LibraryItem): IndexedDoc {
  const title = countTokens(item.title ?? '');
  const body = countTokens(item.excerpt);
  const take = countTokens(item.ownerTake);
  const tf = new Map<string, number>();
  for (const [t, n] of title.tf) tf.set(t, (tf.get(t) ?? 0) + n);
  for (const [t, n] of body.tf) tf.set(t, (tf.get(t) ?? 0) + n);
  for (const [t, n] of take.tf) tf.set(t, (tf.get(t) ?? 0) + n);
  return {
    item,
    fingerprint: fingerprintOf(item),
    tf,
    titleTf: title.tf,
    takeTf: take.tf,
    length: title.length + body.length + take.length,
  };
}

/**
 * A private item is never searchable from the agent tool; a metadata-only item
 * has no excerpt so only its title/domain/take can match.
 */
function eligible(item: LibraryItem, includePrivate: boolean): boolean {
  if (!includePrivate && item.fetchStatus === 'private') return false;
  if (!includePrivate && item.fetchStatus === 'metadata-only') return false;
  return true;
}

function makeSnippet(text: string, terms: string[]): string {
  const clean = String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  let at = -1;
  for (const t of terms) {
    const i = lower.indexOf(t);
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  if (at < 0) return clean.slice(0, SNIPPET_CHARS) + (clean.length > SNIPPET_CHARS ? '…' : '');
  const start = Math.max(0, at - 80);
  const end = Math.min(clean.length, start + SNIPPET_CHARS);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export class LibraryIndex {
  private docs = new Map<string, IndexedDoc>();
  private folderOf = new Map<string, string>();
  private totalLength = 0;
  private lastUpdate: { added: number; updated: number; removed: number } = { added: 0, updated: 0, removed: 0 };

  rebuild(items: LibraryItem[]): void {
    try {
      this.docs.clear();
      this.folderOf.clear();
      this.totalLength = 0;
      for (const item of items) {
        if (!eligible(item, false)) continue;
        const doc = indexItem(item);
        this.docs.set(item.id, doc);
        this.folderOf.set(item.id, item.folderId);
        this.totalLength += doc.length;
      }
      this.lastUpdate = { added: this.docs.size, updated: 0, removed: 0 };
    } catch {
      // Fail-open: a corrupt item shape leaves an empty index, never throws.
      this.docs.clear();
      this.folderOf.clear();
      this.totalLength = 0;
      this.lastUpdate = { added: 0, updated: 0, removed: 0 };
    }
  }

  /** Incremental update: touches only added, changed or removed items. */
  update(items: LibraryItem[]): { added: number; updated: number; removed: number } {
    let added = 0;
    let updated = 0;
    let removed = 0;
    try {
      const seen = new Set<string>();
      for (const item of items) {
        if (!eligible(item, false)) continue;
        seen.add(item.id);
        const fp = fingerprintOf(item);
        const existing = this.docs.get(item.id);
        if (existing && existing.fingerprint === fp) continue;
        if (existing) {
          this.totalLength -= existing.length;
          updated += 1;
        } else added += 1;
        const doc = indexItem(item);
        this.docs.set(item.id, doc);
        this.folderOf.set(item.id, item.folderId);
        this.totalLength += doc.length;
      }
      for (const id of [...this.docs.keys()]) {
        if (!seen.has(id)) {
          const old = this.docs.get(id)!;
          this.totalLength -= old.length;
          this.docs.delete(id);
          this.folderOf.delete(id);
          removed += 1;
        }
      }
      this.lastUpdate = { added, updated, removed };
    } catch {
      this.docs.clear();
      this.folderOf.clear();
      this.totalLength = 0;
      added = updated = removed = 0;
      this.lastUpdate = { added: 0, updated: 0, removed: 0 };
    }
    return this.lastUpdate;
  }

  stats(): { docs: number; avgLength: number; lastUpdate: { added: number; updated: number; removed: number } } {
    return {
      docs: this.docs.size,
      avgLength: this.docs.size ? this.totalLength / this.docs.size : 0,
      lastUpdate: { ...this.lastUpdate },
    };
  }

  search(query: string, opts: LibrarySearchOptions = {}): LibraryHit[] {
    try {
      const terms = [...new Set(tokenize(query ?? ''))];
      if (!terms.length) return [];
      const limit = Math.max(1, Math.min(20, Math.floor(opts.limit ?? 5)));
      const all = [...this.docs.values()].filter(
        (d) => !opts.folderId || opts.folderId === 'all' || d.item.folderId === opts.folderId,
      );
      if (!all.length) return [];
      const N = all.length;
      const avgLen = all.reduce((s, d) => s + d.length, 0) / N || 1;
      const df = new Map<string, number>();
      for (const term of terms) df.set(term, all.filter((d) => d.tf.has(term)).length);

      const hits: LibraryHit[] = [];
      for (const doc of all) {
        let score = 0;
        const matched: string[] = [];
        for (const term of terms) {
          const tf = doc.tf.get(term) ?? 0;
          if (!tf) continue;
          matched.push(term);
          const idf = Math.log(1 + (N - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5));
          const denom = tf + K1 * (1 - B + B * (doc.length / avgLen));
          const base = (tf * (K1 + 1)) / denom;
          const titleBoost = (doc.titleTf.get(term) ?? 0) > 0 ? TITLE_WEIGHT : 1;
          const takeBoost = (doc.takeTf.get(term) ?? 0) > 0 ? TAKE_WEIGHT : 1;
          score += idf * base * Math.max(titleBoost, takeBoost);
        }
        if (score <= 0) continue;
        hits.push({
          item: doc.item,
          score,
          snippet: makeSnippet(doc.item.excerpt, matched),
          owner_stance: doc.item.ownerTake,
          matched,
        });
      }
      hits.sort((a, b) => b.score - a.score || b.item.addedAt - a.item.addedAt || a.item.id.localeCompare(b.item.id));
      return hits.slice(0, limit);
    } catch {
      return [];
    }
  }
}

export function folderExists(folders: LibraryFolder[], folderId: string): boolean {
  return folders.some((f) => f.id === folderId);
}
