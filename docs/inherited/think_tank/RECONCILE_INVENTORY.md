# RECONCILE_INVENTORY — P0 components vs. existing app counterparts

Purpose: ensure the Think Tank REUSES rather than DUPLICATES existing code at
Attach. Each P0 component is listed with its conceptual counterpart(s), exact
paths, and the reconcile action. Nothing is wired in P0 (flag OFF, zero imports).

| P0 component | Existing counterpart(s) (exact path) | Reconcile action at Attach |
|---|---|---|
| `signature.js` (`fnv1a32`, `normalizeSignature`, `sigHash`, `matchLevel`) | `app/public/matey-retrieval.js:22` `hashString` (32-bit FNV keyword index); `app/src-intel/graph.js:26` `contentHash` (64-bit); `app/src-intel/brain.js:58` `fnv1a` | Reuse the existing `hashString` for the keyword index; keep ONE shared FNV. Register the signature-keyed lookup BESIDE `SDRetrieval.searchWorkspace` (`matey-retrieval.js:425`) / `brain.hydrate` — do NOT add a second search stack (spec §3.4). |
| `redaction.js` (`looksSecret`, `redactSecrets`, `redactDeep`, `SECRET_PATTERNS`) | `window.SDRedact` (`app/public/matey-agent-telemetry.js:91`, export `:433`); `SECRET_PATTERNS`/`scanSecret` (`app/public/matey-context.js:21-48`); backend `PrivacyGuard` (`backend/agent/security/privacy_guard.py`) | Extend `SECRET_PATTERNS` / `window.SDRedact`; at Attach delegate the recorder's redactor to `window.SDRedact.text`/`.deep`. |
| `recorder.js` `capPayload` / `countTokens` (4,000-token) | `app/public/matey-context.js:53` `capToolResult` (`DEFAULT_TOOL_TOKEN_LIMIT = 4000`, `:7`); `app/public/sd-runtime-worker.js:154` | Reuse `capToolResult` and its `[Tool output truncated: …]` marker; keep the 4,000 limit. |
| `store.js` `InMemoryStore` (ThinkTankStore) | IndexedDB stores: `app/public/matey-fs.js:18` `MateyFS`; `app/src-intel/config.js:80/91` `sd_intel_ledger`/`sd_intel_brain`; migrations `app/public/matey-migrations.js:248` | Add an IndexedDB `ThinkTankStore` adapter; reuse the additive `schemaVersion`/backup convention from `matey-migrations.js`; run the SAME store-contract suite. |
| `clock.js` `SystemClock`/`FakeClock` | No `FakeClock`; monotonic `performance.now()` at `app/src-intel/brain.js:36`, `runner.js:32`, `router.js:279` | Inject the app clock at Attach; do not add a second time source. |
| `hooks.js` `AgentHooks` (no-op) | `app/public/matey-agent-runtime.js:788-790`; `app/src-intel/exec-bridge.js:395`; `app/public/sd-agent-tools.js:537` `SDWriteGate`; `app/src-intel/voice.js`; `backend/agent/nodes.py:44` `EventSink` | Expose `AgentHooks` as a FACADE over these seams (beforeRun↔beforePlan, dispatch-wrap↔before/afterTool, afterRun↔afterTask, gate/voice↔onOwnerSignal). |
| `harness/*` (`ScriptedProvider`, `FakeRepo`, `SimOwner`, `TraceRecorder`/`Replayer`) | `harness/mocks/mock-provider.mjs`; `harness/golden/`; `harness/corpora/`; `harness/seeds/` | Align with existing harness conventions; merge fixtures into `harness/corpora/` at P5 (evals in CI). |
| `harness/trace.js` `routeTier` (stub) | `app/src-intel/router.js`; `app/src-intel/ladder.js` (budget ladder); `app/src-intel/lenses.js` `LENSES` | Reuse/extend the existing router + ladder at P1; the P0 `routeTier` is a deterministic stub for replay only. |
| (no P0 counter — correct) | `window.SDTelemetry` (`app/public/matey-agent-telemetry.js`), 200K/run, 2M/day, warn 80% | Budget Governor READS these counters; add a `think_tank` spend category only. Build NO second counter. |

## Future P1+ counterparts already in `app/src-intel/` (reconcile at their gate)

| Think Tank concept | Existing file | Action |
|---|---|---|
| Lens Runner / lens registry | `app/src-intel/lenses.js` (`LENSES`) | Extend, don't duplicate. |
| Risk Router | `app/src-intel/router.js` | Extend. |
| Budget Governor ladder | `app/src-intel/ladder.js` | Reuse ladder states. |
| Ledger / doctrine store | `app/src-intel/ledger.js` | Reuse ledger. |
| Evidence handles | `app/src-intel/evidence.js` | Reuse `ev:<kind>:<id>` resolution. |
| Invariants | `app/src-intel/invariants.js` | Reuse checks. |
| Doctrine state machine | `app/src-intel/states.js` | Reuse states. |

## P3/P4 stateful caches (reconcile at Attach)

These are in-memory only in P3/P4 (flag OFF, standalone). At Attach each must be
persisted or rebuilt deterministically; none may become a second source of truth.

| Cache | Where | Lifetime / rebuild | Reconcile action at Attach |
|---|---|---|---|
| Signature memoization (`PARTS_CACHE`) | `app/public/think-tank/src/retrieval.js` | Module-level `Map<signature, parts[]>`; grows with distinct signatures | Bound it (LRU) and key on the app's FNV index (`matey-retrieval.js hashString`); clear on config/model change. |
| Scout buffers | `app/public/think-tank/src/scout.js` (`buffers`, `dismissed`, `lastShown`) | Per-process; `Map<pattern, events[]>` + suppression timestamps | Persist to `tt_suggestion`/owner-signal tables; rebuild from events on startup; reset on master OFF. |
| Hypothesis queue state | `app/public/think-tank/src/hypothesis.js` (`items`) | Per-process array | Persist to `tt_hypothesis` (spec Part 5); load on startup. |
| Lens muting stats | `app/public/think-tank/src/muting.js` (`runs`, `muted`) | Derived from `tt_lens_run` firings | Rebuild from `tt_lens_run` on startup; do not store a parallel counter. |
| Doctrine transient counters | `app/public/think-tank/src/doctrine.js` (`_tasks`, `_corrSinceContest`) | Per-doctrine in memory | Persist `corroborated`/`contradicted`/`shadow_*` in `tt_doctrine`; keep `_tasks` as an independence guard rebuilt from `tt_doctrine_event`. |