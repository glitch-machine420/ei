/**
 * Memory retrieval — BM25 over title/text/tags plus structured filters.
 *
 * Ranking follows spec §4.5: keyword/tag match first, then recency, then
 * confidence. Only active records are eligible unless the caller asks for
 * history. Every hit says why it was retrieved, and any failure returns an
 * empty list rather than throwing, because memory must never break a run.
 */

import type { BrainRecord, Confidence, RecordKind, RecordStatus } from './types';

export interface RetrieveOptions {
  kinds?: RecordKind[];
  workspace?: string;
  scope?: string;
  confidence?: Confidence[];
  /** Include superseded/retracted records (history view only). */
  includeHistory?: boolean;
  limit?: number;
}

export interface RetrievalHit {
  record: BrainRecord;
  score: number;
  /** Matched query terms, for the inspector and the trace. */
  why: string;
}

const K1 = 1.2;
const B = 0.75;
const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'is', 'was', 'were', 'it',
  'this', 'that', 'with', 'as', 'at', 'by', 'be', 'we', 'i', 'you', 'do', 'does', 'did',
]);

/**
 * Very light stemming, enough to match "deleted" with "deleting" and "keys"
 * with "key". A full stemmer would be a dependency and a new failure mode; this
 * only strips the suffixes that actually cost recall on the real corpus.
 */
function stem(token: string): string {
  if (token.length <= 4) return token;
  for (const suffix of ['ing', 'ed', 'es', 's']) {
    if (token.endsWith(suffix) && token.length - suffix.length >= 3) {
      return token.slice(0, -suffix.length);
    }
  }
  return token;
}

export function tokenize(text: string): string[] {
  return (text ?? '')
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}

/** Lower is more recent; used as a deterministic tie-break. */
function recencyKey(r: BrainRecord): string {
  return r.updatedAt ?? r.createdAt;
}

const CONFIDENCE_RANK: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };
const STATUS_RANK: Record<RecordStatus, number> = {
  active: 3,
  proposed: 2,
  superseded: 1,
  retracted: 0,
};

interface Indexed {
  record: BrainRecord;
  tf: Map<string, number>;
  titleTf: Set<string>;
  length: number;
}

function indexRecord(record: BrainRecord): Indexed {
  const text = [record.title, record.text, record.tags.join(' '), record.kind].join(' ');
  const tokens = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { record, tf, titleTf: new Set(tokenize(record.title)), length: tokens.length };
}

/** A hit must reach this share of the best score to be injected at all. */
export const RELATIVE_SCORE_CUTOFF = 0.45;

export function search(
  records: BrainRecord[],
  query: string,
  opts: RetrieveOptions = {},
): RetrievalHit[] {
  try {
    const limit = opts.limit ?? 5;
    const terms = tokenize(query);
    if (!terms.length) return [];

    const eligible = records.filter((r) => {
      if (!opts.includeHistory && r.status !== 'active') return false;
      if (opts.kinds && !opts.kinds.includes(r.kind)) return false;
      if (opts.workspace && r.workspace !== opts.workspace && r.workspace !== 'global') return false;
      if (opts.scope && r.scope !== opts.scope) return false;
      if (opts.confidence && !opts.confidence.includes(r.confidence)) return false;
      return true;
    });
    if (!eligible.length) return [];

    const docs = eligible.map(indexRecord);
    const avg = docs.reduce((s, d) => s + d.length, 0) / docs.length || 1;
    const df = new Map<string, number>();
    for (const term of terms) {
      df.set(term, docs.filter((d) => d.tf.has(term)).length);
    }
    const N = docs.length;

    const hits: RetrievalHit[] = [];
    for (const doc of docs) {
      let score = 0;
      const matched: string[] = [];
      for (const term of terms) {
        const f = doc.tf.get(term) ?? 0;
        if (!f) continue;
        matched.push(term);
        const n = df.get(term) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        score += idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + B * (doc.length / avg))));
      }
      if (!matched.length) continue;
      // The title names the subject of the record, so a title match counts for
      // more than the same word buried in the body.
      const titleHits = matched.filter((t) => doc.titleTf.has(t)).length;
      if (titleHits) score *= 1 + 0.35 * titleHits;
      // Tag hits are the "feature tag match" the spec ranks first.
      const tagHit = doc.record.tags.some((t) => terms.includes(t.toLowerCase()));
      if (tagHit) score *= 1.25;
      if (doc.record.createdBy === 'owner') score *= 1.1;
      hits.push({
        record: doc.record,
        score,
        why: `matched ${matched.join(', ')}${tagHit ? ' (tag)' : ''}`,
      });
    }

    hits.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const rec = recencyKey(b.record).localeCompare(recencyKey(a.record));
      if (rec !== 0) return rec;
      const conf = CONFIDENCE_RANK[b.record.confidence] - CONFIDENCE_RANK[a.record.confidence];
      if (conf !== 0) return conf;
      return STATUS_RANK[b.record.status] - STATUS_RANK[a.record.status];
    });
    // Injecting a weak third hit is worse than injecting two good ones: a hit
    // that scores far below the best match is dropped rather than padded in.
    const best = hits[0]?.score ?? 0;
    return hits.filter((h) => h.score >= best * RELATIVE_SCORE_CUTOFF).slice(0, limit);
  } catch {
    return [];
  }
}

/** Conservative token estimate: ~4 characters per token, never under 1. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil((text ?? '').length / 4));
}
