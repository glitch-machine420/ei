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
  {
    key: 'library-webview-image',
    kind: 'failure',
    title: 'Library card rendered a remote favicon in the WebView',
    text: 'The first Library card rendered the stored favicon in an img tag. That would make the WebView fetch a page-supplied URL directly, bypassing the native-only SSRF-guarded fetch pipeline and potentially sending WebView cookies; it also showed a broken tile. Fixed by using a letter tile so card rendering makes no network request.',
    tags: ['library', 'security', 'fetch', 'webview', 'repair'],
    confidence: 'high',
    evidenceRefs: ['file:src/ui/library.ts'],
  },
  {
    key: 'library-snapshot-order',
    kind: 'failure',
    title: 'Snapshot import chose the lexicographically last filename',
    text: 'Library snapshot import sorted filenames as strings, so snapshot-9999999999999 shadowed a clean export named snapshot-1797297432147. The device proof read the older tampered snapshot for both a clean import and a tamper test. Fixed by ordering snapshot filenames by their numeric timestamp.',
    tags: ['library', 'snapshot', 'ordering', 'repair'],
    confidence: 'high',
    evidenceRefs: ['file:src/ui/library.ts'],
  },
  {
    key: 'library-settings-notice',
    kind: 'failure',
    title: 'Library export and import notices were hidden while settings was open',
    text: 'The Library page rendered the notice only on the list panel, so export, import and tamper results produced while the settings panel was open never appeared, and the device script timed out waiting for them. Fixed by rendering the notice above both panels.',
    tags: ['library', 'ui', 'notice', 'repair'],
    confidence: 'high',
    evidenceRefs: ['file:src/ui/library.ts'],
  },
  {
    key: 'library-tool-untrusted',
    kind: 'decision',
    title: 'Every library_search result is wrapped untrusted even with context.v2 off',
    text: 'The library_search tool is read-only in every mode and returns owner_stance as a separate field from snippet, never merged. Every result is wrapped in untrusted data delimiters at the tool-result layer regardless of the context.v2 flag, tokens are capped at 400, and private or metadata-only items are excluded. Hostile excerpts cannot trigger a tool, change rules, write memory or pass the evidence gate.',
    tags: ['library', 'tool', 'untrusted', 'security'],
    confidence: 'high',
    evidenceRefs: ['file:src/library/tools.ts'],
  },
  {
    key: 'library-citation-gate',
    kind: 'decision',
    title: 'E3a evidence gate flags missing or not-retrieved library citations',
    text: 'The final-message gate now checks library citations like lib-0001: citing an item that does not exist, or that was not returned by library_search in the same turn, fails the gate with an explicit reason. Citation chips in the agent message open the item detail in the Library page.',
    tags: ['library', 'citation', 'evidence', 'gate'],
    confidence: 'high',
    evidenceRefs: ['file:src/library/citations.ts', 'file:src/agent/dod.ts'],
  },
];

export const FUTURE_CASES: SeedCase[] = [
  { id: 'f01', query: 'why was the E3 hold-out burned?', expect: ['holdout-consumed'] },
  { id: 'f02', query: 'why did the precision threshold change from 0.5?', expect: ['precision-threshold'] },
  { id: 'f03', query: 'why are the snapshot tests no longer skipped?', expect: ['snapshot-fixture'] },
  { id: 'f04', query: 'which definitions of the context invariants won?', expect: ['rctx-authoritative'] },
  { id: 'f05', query: 'when can memory injection be turned on?', expect: ['injection-criteria'] },
  { id: 'f06', query: 'why does a library card not load a remote favicon image?', expect: ['library-webview-image'] },
  { id: 'f07', query: 'why was a tampered library snapshot imported instead of the new export?', expect: ['library-snapshot-order'] },
  { id: 'f08', query: 'why did the library export notice not show in settings?', expect: ['library-settings-notice'] },
  { id: 'f09', query: 'how are library search results wrapped as untrusted data?', expect: ['library-tool-untrusted'] },
  { id: 'f10', query: 'what happens when the agent cites a library item not retrieved this turn?', expect: ['library-citation-gate'] },
];
