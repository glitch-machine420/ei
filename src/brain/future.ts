/**
 * Sealed "future" set for the brain (E4 Task 0 repair 3d).
 *
 * Built from REAL decisions and real defects met during the E4 run, each
 * labelled as a situation. Entries are added only when the event actually
 * happens in E4; the file's sha256 is recorded in the ledger before its single
 * measurement through scripts/holdout.sh future at the E4b gate. Never edit an
 * entry after that consumed marker exists.
 */

import type { SeedCase, SeedRecord } from './seed';

export const FUTURE_RECORDS: SeedRecord[] = [
  {
    key: 'holdout-consumed',
    kind: 'failure',
    title: 'E3 hold-out was burned by running it in every test',
    text: 'The E3 sealed hold-out ran on every npm test, so it is contaminated: used as repeated feedback. It must never be quoted as a generalisation estimate. Sealed sets now run only through scripts/holdout.sh, which writes a consumed marker with the set sha256 and refuses a second run.',
    tags: ['measurement', 'holdout', 'tests', 'repair'],
    confidence: 'high',
    evidenceRefs: ['file:scripts/holdout.sh'],
    symptoms: ['hold-out executed on every test run'],
    rootCause: 'tests/brain-eval.test.ts executed runHoldout on every npm test',
    fix: 'moved hold-out execution to an explicit once-only script with a hash marker',
    regressionTest: 'scripts/holdout.sh',
  },
  {
    key: 'precision-threshold',
    kind: 'decision',
    title: 'precision@3 threshold was lowered from 0.5 to 0.30 after arithmetic',
    text: 'With one expected record per case in a 3-hit window, precision@3 cannot exceed 1/3; with the two two-expected tune cases the ceiling is 20/54 = 0.3704, so the original 0.5 threshold was unreachable. The new 0.30 value was set below the observed first-run 0.361, so it came from the observed result rather than from the metric definition.',
    tags: ['measurement', 'precision', 'threshold', 'repair'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/DECISIONS.md'],
  },
  {
    key: 'snapshot-fixture',
    kind: 'failure',
    title: 'Two snapshot tests were skipped because no fixture was committed',
    text: 'tests/snapshot-file.test.ts skipped both its tests when EI_SNAPSHOT was unset. The device-pulled snapshot is now committed at evidence/device/e3a-brain-snapshot.jsonl and used as the default fixture, so both tests run in normal npm test.',
    tags: ['tests', 'snapshot', 'skip', 'repair'],
    confidence: 'high',
    evidenceRefs: ['file:tests/snapshot-file.test.ts'],
  },
  {
    key: 'rctx-authoritative',
    kind: 'decision',
    title: 'R-CTX definitions found in the reference repo and made authoritative over C1 to C10',
    text: 'The real R-CTX-1 to R-CTX-13 names and semantics were found read-only in the reference repo docs/context branch files context/p0-audit, context/p1-interfaces and context/p2-assembly. They are authoritative where they differ from ei C1 to C10; the differences are recorded in docs/ei/CONTEXT_SPEC.md.',
    tags: ['context', 'rctx', 'reconciliation'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/CONTEXT_SPEC.md'],
  },
  {
    key: 'injection-criteria',
    kind: 'decision',
    title: 'Numeric criteria set before memory injection can be turned on',
    text: 'Injection stays off until a fresh uncontaminated sealed set with n at least 30 reports recall@3 at least 0.85, precision@3 at least 0.60, wrong-injection at most 0.05 and tokens per turn at most 600. The tune set has n 18 and wrong-injection 0.111, so the criteria do not hold yet.',
    tags: ['memory', 'injection', 'threshold', 'criteria'],
    confidence: 'high',
    evidenceRefs: ['file:docs/ei/BRAIN_SPEC.md'],
  },
];

export const FUTURE_CASES: SeedCase[] = [
  { id: 'f01', query: 'why was the E3 hold-out burned?', expect: ['holdout-consumed'] },
  { id: 'f02', query: 'why did the precision threshold change from 0.5?', expect: ['precision-threshold'] },
  { id: 'f03', query: 'why are the snapshot tests no longer skipped?', expect: ['snapshot-fixture'] },
  { id: 'f04', query: 'which definitions of the context invariants won?', expect: ['rctx-authoritative'] },
  { id: 'f05', query: 'when can memory injection be turned on?', expect: ['injection-criteria'] },
];
