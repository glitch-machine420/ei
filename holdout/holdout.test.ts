import { describe, expect, it } from 'vitest';
import { runFuture, runHoldout, seedFutureStore, seedStore } from '../src/brain/eval';
import { BrainStore, type BrainStorage } from '../src/brain/store';

/**
 * Explicit sealed-set run. This file is ONLY executed by
 * `scripts/holdout.sh <ledger-id> <set>`; it is outside the normal test include.
 * The script writes the consumed marker (set sha256) before running, so the same
 * set can never be run twice.
 *
 * Reports always include n. The E3 set is CONTAMINATED: used as repeated
 * feedback, never a generalisation estimate.
 */
function memStorage(): BrainStorage {
  const map = new Map<string, string>();
  return { get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) };
}

const set = process.env.EI_HOLDOUT_SET === 'future' ? 'future' : process.env.EI_HOLDOUT_SET === 'e3' ? 'e3' : null;

describe('sealed set (explicit, once)', () => {
  it('runs the requested sealed set exactly as invoked and reports n', () => {
    expect(set).not.toBeNull();
    const store = new BrainStore({ storage: memStorage() });
    const keys = set === 'future' ? seedFutureStore(store) : seedStore(store);
    const report = set === 'future' ? runFuture(store, keys) : runHoldout(store, keys);
    const perTurn = report.tokensInjected / Math.max(1, report.cases.length);
    const contaminated = set === 'e3' ? ' CONTAMINATED (used as repeated feedback; not a generalisation estimate)' : '';
    // eslint-disable-next-line no-console
    console.log(
      `sealed ${set} n=${report.cases.length}: recall@3=${report.recallAt3.toFixed(3)} precision@3=${report.precisionAt3.toFixed(3)} ` +
        `wrong=${report.wrongInjectionRate.toFixed(3)} anyExtra=${report.anyExtraRate.toFixed(3)} ` +
        `tokens/turn=${perTurn.toFixed(0)} misses=${report.misses.join(',') || 'none'}${contaminated}`,
    );
    expect(report.cases.length).toBeGreaterThan(0);
  });
});
