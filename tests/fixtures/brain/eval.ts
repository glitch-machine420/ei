/**
 * Measurement harness (spec §4.6 A1/A2/A6, brief T2).
 *
 * Written before any retrieval tuning: it seeds a store from the real-history
 * corpus, runs labelled cases, and reports recall@3, precision@3, the
 * wrong-injection rate and the tokens injected. The baseline is "no memory",
 * which is measured with the same code path so the comparison is honest.
 */

import { estimateTokens, search } from '../../../src/brain/retrieve';
import { HOLDOUT_CASES } from './holdout';
import { FUTURE_CASES, FUTURE_RECORDS } from './future';
import { SEED_RECORDS, TUNE_CASES, type SeedCase, type SeedRecord } from './seed';
import { BrainStore } from '../../../src/brain/store';
import type { BrainRecord } from '../../../src/brain/types';

export interface CaseResult {
  id: string;
  query: string;
  expected: string[];
  retrieved: string[];
  /** Expected keys that came back in the top 3. */
  hits: string[];
  /** Retrieved keys that were not expected. */
  wrong: string[];
  /** Retrieved keys the case marked as actively misleading. */
  forbidden: string[];
  tokens: number;
}

export interface EvalReport {
  set: 'tune' | 'holdout' | 'future' | 'baseline';
  cases: CaseResult[];
  recallAt3: number;
  precisionAt3: number;
  /** Share of cases where a forbidden record was injected. */
  wrongInjectionRate: number;
  /** Share of cases where any unexpected record appeared (the first, stricter reading). */
  anyExtraRate: number;
  tokensInjected: number;
  /** Cases where nothing expected was retrieved. */
  misses: string[];
}

/** Seeds the corpus and returns the mapping from seed key to allocated record id. */
export function seedStore(store: BrainStore, extra: SeedRecord[] = []): Map<string, string> {
  const keys = new Map<string, string>();
  for (const seed of [...SEED_RECORDS, ...extra]) {
    const made = store.propose({
      kind: seed.kind,
      title: seed.title,
      text: seed.text,
      tags: seed.tags,
      scope: seed.scope ?? 'project',
      confidence: seed.confidence ?? 'high',
      principle: seed.principle,
      provenance: { evidenceRefs: seed.evidenceRefs ?? [], traceIds: [`seed:${seed.key}`] },
      createdBy: 'owner',
      symptoms: seed.symptoms,
      rootCause: seed.rootCause,
      fix: seed.fix,
      regressionTest: seed.regressionTest,
    });
    if (!made.ok) throw new Error(`seed ${seed.key}: ${made.reason}`);
    const confirmed = store.confirm(made.value.id, { actor: 'owner' });
    if (!confirmed.ok) throw new Error(`seed ${seed.key}: ${confirmed.reason}`);
    keys.set(seed.key, made.value.id);
  }
  return keys;
}

function runCases(
  records: BrainRecord[],
  keys: Map<string, string>,
  cases: SeedCase[],
  set: EvalReport['set'],
): EvalReport {
  const idToKey = new Map([...keys.entries()].map(([k, id]) => [id, k]));
  const results: CaseResult[] = [];

  for (const c of cases) {
    const hits = search(records, c.query, { limit: 3 });
    const retrieved = hits.map((h) => idToKey.get(h.record.id) ?? h.record.id);
    const expected = c.expect;
    const found = retrieved.filter((k) => expected.includes(k));
    const wrong = retrieved.filter((k) => !expected.includes(k));
    const forbidden = retrieved.filter((k) => (c.forbid ?? []).includes(k));
    const tokens = hits.reduce((sum, h) => sum + estimateTokens(`${h.record.title} ${h.record.text}`), 0);
    results.push({
      id: c.id,
      query: c.query,
      expected,
      retrieved,
      hits: found,
      wrong,
      forbidden,
      tokens,
    });
  }

  const n = results.length || 1;
  const recall = results.reduce((s, r) => s + (r.hits.length ? 1 : 0), 0) / n;
  const precision =
    results.reduce((s, r) => s + (r.retrieved.length ? r.hits.length / r.retrieved.length : 0), 0) / n;
  const wrongRate = results.reduce((s, r) => s + (r.forbidden.length ? 1 : 0), 0) / n;
  const anyExtra = results.reduce((s, r) => s + (r.wrong.length ? 1 : 0), 0) / n;
  return {
    set,
    cases: results,
    recallAt3: recall,
    precisionAt3: precision,
    wrongInjectionRate: wrongRate,
    anyExtraRate: anyExtra,
    tokensInjected: results.reduce((s, r) => s + r.tokens, 0),
    misses: results.filter((r) => r.hits.length === 0).map((r) => r.id),
  };
}

export function runTune(store: BrainStore, keys: Map<string, string>): EvalReport {
  return runCases(store.active(), keys, TUNE_CASES, 'tune');
}

export function runHoldout(store: BrainStore, keys: Map<string, string>): EvalReport {
  return runCases(store.active(), keys, HOLDOUT_CASES, 'holdout');
}

/** Sealed future set built from real E4 events; run once via scripts/holdout.sh. */
export function runFuture(store: BrainStore, keys: Map<string, string>): EvalReport {
  return runCases(store.active(), keys, FUTURE_CASES, 'future');
}

/** Seeds the E4 future corpus extension on top of the E3 corpus. */
export function seedFutureStore(store: BrainStore): Map<string, string> {
  return seedStore(store, FUTURE_RECORDS);
}

/**
 * Baseline: no memory at all, so nothing is retrieved and nothing is injected.
 * Measured on the tune set only; the sealed hold-out is not touched by normal
 * test runs (C1 of the E4 Task 0 repair).
 */
export function runBaseline(keys: Map<string, string>): EvalReport {
  return runCases([], keys, TUNE_CASES, 'baseline');
}
