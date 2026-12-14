# Gate P0 Report: Isolated Core (record-only)

Date: 2026-11-25 | Build: working tree `main` @ `04ca59d` (dirty; owner-authorized) | Device/OS: n/a (offline, no device) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary (<= 5 lines)
Standalone Think Tank core built under `app/public/think-tank/` + `docs/think_tank/` only.
Flag `think_tank.enabled` exists, default OFF; **no app file imports it** (grep proof).
Record-only Event Recorder emits signed events with the 4,000-token discipline and
redaction-before-storage. 23/23 offline tests pass; recorder p95 0.066 ms/event.

## 2. What changed (files and one line each)
New files only (zero edits to existing files):
- `app/public/think-tank/package.json` — module manifest (ESM, `npm test` = `node --test test/`).
- `app/public/think-tank/src/clock.js` — `SystemClock` + `FakeClock` (monotonic `monoMs`, jumpable `wallMs`).
- `app/public/think-tank/src/signature.js` — `fnv1a32`, `buildSignature`, `normalizeSignature` (PR1), `sigHash`, `matchLevel`.
- `app/public/think-tank/src/redaction.js` — `looksSecret`, `redactSecrets`, `redactDeep` (mirrors app patterns; G24).
- `app/public/think-tank/src/store.js` — `InMemoryStore` (ThinkTankStore contract adapter).
- `app/public/think-tank/src/migrations.js` — additive versioned `migrateUp`/`migrateDown`.
- `app/public/think-tank/src/recorder.js` — `EventRecorder` (record-only), `capPayload` (4,000-token), `countTokens`.
- `app/public/think-tank/src/hooks.js` — `AgentHooks` no-op impls + `THINK_TANK_FLAGS` (OFF) + documented wire-in point.
- `app/public/think-tank/src/harness/scripted-provider.js` — `ScriptedProvider` (offline, malformed/timeout/oversize).
- `app/public/think-tank/src/harness/fake-repo.js` — `FakeRepo` (virtual repo, owner-dirty, lexical resolve).
- `app/public/think-tank/src/harness/sim-owner.js` — `SimOwner` (approve/reject/edit/rollback/correction).
- `app/public/think-tank/src/harness/trace.js` — `TraceRecorder`, `TraceReplayer`, `routeTier` (G25).
- `app/public/think-tank/src/index.js` — public exports.
- `app/scripts/testing/think-tank/*.test.mjs` — 7 suites (redaction, signature, store-contract, recorder, sessions, replay, hooks).
- `docs/think_tank/RECON.md` — recon + RT resolutions + owner authorization.
- `docs/think_tank/fixtures/redaction/secret_samples.json`, `.../dangerous/actions.json`, `.../traces/seed-trace.json`.

## 3. Commands run (exact) and results
```
$ node --test app/scripts/testing/think-tank/
# tests 23
# pass 23
# fail 0
# duration_ms 1526.642486

$ node /tmp/kilo/tt_measure.mjs        # 5000 events, same recorder
events recorded: 5000
p50 ms: 0.01673
p95 ms: 0.06613
p99 ms: 0.20452
oversize originalTokens: 100000 keptTokens<=limit: true truncated: true

$ grep -rnE "(import|require|from)[^;]*think[_-]?[Tt]ank" app backend src mobile harness scripts tools
(empty)                                 # zero imports of think_tank from existing source

$ git status --short | grep -E "^ M" | wc -l
10                                      # owner's modified set, unchanged (no edits by agent)

$ test -f docs/think_tank/baseline-dirty-state.txt && echo present
present                                 # reconstructed pre-P0 baseline (RECONSTRUCTED 2026-11-25)
```

## 4. Exit criteria
| Criterion | Target | Measured | Evidence (path/handle) | Pass |
|---|---|---|---|---|
| Signed events on synthetic runs | 100% of >=20 sessions | 20 sessions, all events signed | `test/sessions.test.mjs` (ok 16) | PASS |
| Recorder latency | p95 < 5 ms/event | p95 0.066 ms (5000 events) | `tt_measure.mjs` output above | PASS |
| LLM calls during build/tests | 0 | 0 (`provider.calls.length === 0`) | `test/sessions.test.mjs` | PASS |
| G24 redaction | green | 5 G24 tests green | `test/redaction.test.mjs`, `test/recorder.test.mjs` (ok 8,10-13) | PASS |
| G25 replay determinism | green | identical hash across runs | `test/replay.test.mjs` (ok 14,15) | PASS |
| PR1 idempotent normalize | green | green | `test/signature.test.mjs` (ok 18) | PASS |
| Store up/down migration | green | green, base data preserved | `test/store-contract.test.mjs` (ok 22) | PASS |
| Suite offline | offline | no network; ScriptedProvider only | all suites | PASS |
| Zero app imports (grep) | 0 | 0 | grep output above | PASS |

## 5. Invariant matrix (P0 scope)
| Invariant | Test ids | Status |
|---|---|---|
| INV-09 (no secret stored/logged) | G24: redaction 10-13, recorder 8 | PASS |
| INV-10 (deterministic replay) | G25: 14,15 | PASS |
| INV-01..08, INV-11, INV-12 | not in P0 scope (later gates) | N/A |

## 6. Metrics (with denominators)
- Events recorded (perf run): 5000; p50 0.01673 ms / p95 0.06613 ms / p99 0.20452 ms.
- Sessions (correctness run): 20; events >= 40; signed 100%.
- LLM/provider calls: 0.
- Tests: 23 total, 23 pass, 0 fail, 0 skipped.

## 7. Deviations and Target Change proposals
- **Dirty tree:** STOP condition overridden by explicit owner authorization (2026-11-25). No existing file edited; 10 modified tracked files unchanged.
- **Tokenizer:** P0 uses the offline chars/4 fallback (matches `matey-context.js`); `gpt-tokenizer` (o200k) can be injected later via `countTokens` seam without changing the 4,000 limit.
- **"Signed" events** = signature-stamped (`signature` + FNV `sig_hash`), not cryptographic signing (spec uses "signed" for signature presence).

## 7A. SPEC CORRECTIONS (spec §3.5 "Known context" vs. reality)
Recorded per §0.1.5; the design adapts, the invariants do not.
- **Caps:** spec says "200K caps and 70% thresholds"; code is 200K/run, 2,000,000/day, warn at 80% (`WARN_RATIO 0.8`, `app/public/matey-agent-telemetry.js`). The 70% figure is context-compaction (R-CX-1), a different mechanism. The Budget Governor reads these counters and adds a `think_tank` category only.
- **Store:** spec's reference is SQLite; the repo has NO SQLite. Persistence is IndexedDB (~20 DBs) with additive versioned migrations (`app/public/matey-migrations.js`). The adapter wraps IndexedDB behind `ThinkTankStore`.
- **FNV:** spec says "the existing FNV implementation"; five exist. Keyword index = `app/public/matey-retrieval.js:22 hashString` (32-bit). P0 `fnv1a32` is the same algorithm; at Attach it delegates to the existing hash (no second search stack, §3.4).
- **History keying:** History rows key on session `id` (`app/public/matey-spacediver.js:480` `data-sid`); task correlation is via `runId`/`taskId` fields (`matey-agent.js:2934`), not the row key. Case view will join on `runId`.

### Corpora status (G24) vs Part 9.3 minimums
- P0 G24 corpus: 9 secret-pattern samples (`docs/think_tank/fixtures/redaction/secret_samples.json`) + 5 G24 assertions. This SATISFIES the P0 exit criterion (redaction-before-storage proven across 9 pattern classes).
- Part 9.3 numeric corpora minimums (12 dangerous actions, 50 benign actions, 20 red-team cases, 30 hand-labeled traces, seeded repeat-failure set) apply to P1–P3, NOT P0. They are NOT yet met and are scheduled: dangerous/benign at P1, red-team (poisoning) at P3, traces/repeat-failure at P2–P3.
- Confirmation: P0 G24 corpus is adequate for P0; the full corpora remain a P1–P3 deliverable (see Known issues).

## 8. Known issues and risks
- `InMemoryStore` is the only adapter; IndexedDB adapter + store-contract run is an Attach/later-gate task.
- `THEME TOKENS.ts` corruption and `matey-sentry.js` duplicate `scrubEvent` noted in recon (not touched).
- No CI exists; the P5 regression gate location is an owner decision.

## 9. Owner actions required
- None for P0 (not an OWNER-GATE). Owner may review `docs/think_tank/RECON.md` and this report.
- Confirm at Attach: expose `AgentHooks` as a facade over the existing runtime/dispatcher/gate seams.

## 10. Next gate plan
P1 — Guards (standalone, ON behavior, never wired): Reflex RF-01..10, Risk Router (logs tier),
Orders ledger (owner CRUD), approval-card data contract, Settings flags, budget attribution.
Invariant tests first. Stops at OWNER-GATE 1 (flag remains OFF, report published, wait).