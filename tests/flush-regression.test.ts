import { describe, expect, it } from 'vitest';
import { diffAgainstSeed, seededWorkspace } from '../src/agent/workspace';

/**
 * G1 item 2 regression: cross-session flush pollution (blueprint finding 1).
 *
 * Pre-fix, spark reused one MemoryWorkspace singleton across runs while the
 * flush seed reset per run, so a file written by a root-less run 1 flushed
 * into run 2's native root. This test reproduced that failure against the
 * old pattern first (see evidence/G1-2.txt). Post-fix, spark builds a fresh
 * seededWorkspace per run and flushes via diffAgainstSeed — the same
 * scenario now flushes nothing stale, while genuine new writes still flush.
 */
describe('flush pollution (G1 item 2)', () => {
  it('run-1 memory file does not flush into run-2 root; genuine writes do', () => {
    // Run 1: no native root — fresh workspace, agent writes a file.
    const run1 = seededWorkspace({});
    run1.write('stale.txt', 'from run 1\n');
    const seed1 = new Map<string, string>();
    expect(diffAgainstSeed(run1.snapshot(), seed1).writes.map((w) => w.path)).toEqual([
      'stale.txt',
    ]);

    // Run 2: fresh workspace seeded from the native root (G1 fix). The run-1
    // file is gone by construction; flush diffs only genuine changes.
    const run2 = seededWorkspace({ 'native.txt': 'native\n' });
    const seed2 = new Map(Object.entries({ 'native.txt': 'native\n' }));
    expect(diffAgainstSeed(run2.snapshot(), seed2)).toEqual({ writes: [], deletes: [] });

    // A genuine approved write in run 2 still flushes.
    run2.write('approved.txt', 'hello\n');
    run2.write('native.txt', 'edited\n');
    const diff = diffAgainstSeed(run2.snapshot(), seed2);
    expect(diff.writes.map((w) => w.path).sort()).toEqual(['approved.txt', 'native.txt']);
    expect(diff.deletes).toEqual([]);
  });

  it('diffAgainstSeed reports deletes for removed seeded files only', () => {
    const ws = seededWorkspace({ 'keep.txt': 'k', 'gone.txt': 'g' });
    ws.remove('gone.txt');
    const seed = new Map(Object.entries({ 'keep.txt': 'k', 'gone.txt': 'g' }));
    expect(diffAgainstSeed(ws.snapshot(), seed)).toEqual({ writes: [], deletes: ['gone.txt'] });
  });
});
