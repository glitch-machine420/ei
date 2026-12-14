# FINAL BUILD GATE Report: P5 Evals in CI + Portability (standalone, flag OFF)

Date: 2026-11-25 | Build: working tree `main` @ `04ca59d` (dirty; owner-authorized) | Device/OS: n/a (offline, no device) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary (<= 5 lines)
P5 built under `app/public/think-tank/` + `docs/think_tank/` only: offline eval + metrics
report, regression gate, invariant-matrix auto-generation, export/import with hash
verification, forget cascade, retention/idle jobs, and docs. `think_tank.enabled`
stays OFF; no app import; root `package.json` untouched. 178/178 offline tests
pass; `tt:eval` 1.45 s, `tt:gate` 1.13 s (both < 5 min). **Stops at FINAL BUILD
GATE.**

## 2. What changed (new files only; zero pre-existing edits except the authorized `app/public/think-tank/package.json` scripts)
- `app/public/think-tank/src/invariant-matrix.js` — `buildMatrix`, `INVARIANTS` (derived from test markers).
- `app/public/think-tank/src/portability.js` — `exportAll`, `importAll`, `forgetDoctrine`, `forgetEverything`, `forgetCascadeCheck`.
- `app/public/think-tank/src/retention.js` — `runRetention`, `runIdleJobs` (idle+charging+learning, bounded, idempotent, owner notice).
- `app/public/think-tank/src/eval.js` — `runEval` (offline metrics + markdown report).
- `app/public/think-tank/src/gate.js` — `runGate` (RMR/overhead/invariant failures).
- `app/public/think-tank/scripts/tt-eval.mjs`, `app/public/think-tank/scripts/tt-gate.mjs` — npm entry points.
- `app/public/think-tank/package.json` — added `tt:eval`, `tt:gate` scripts (authorized; root untouched).
- `app/scripts/testing/think-tank/{invariant-matrix,portability,retention,eval-gate,full-replay}.test.mjs` — 5 new suites.
- `app/public/think-tank/src/index.js` — added P5 exports (P0 file, additive edit within module).
- `docs/think_tank/HOW_THE_AGENT_LEARNS.md`, `STUDY_GUIDE.md`, `DEFINITION_OF_DONE.md` — docs.
- `docs/think_tank/reports/metrics_2026-11-25.md` — generated metrics report.
- `docs/think_tank/REPORT_P5.md` — this report.

## 3. Commands run (exact) and results
```
$ node --test app/scripts/testing/think-tank/
# tests 178
# pass 178
# fail 0
# skipped 0

$ (cd think_tank && time npm run tt:eval --silent)
... metrics table ...
[tt:eval] wrote .../reports/metrics_2026-11-25.md in 175 ms
real 0m1.452s

$ (cd think_tank && time npm run tt:gate --silent)
[tt:gate] eval+matrix+gate in 267 ms (< 300000 ms required)
[tt:gate] matrix missing: (none)
[tt:gate] overhead 5.80% | RMR 0.567 | convene 12.0%
[tt:gate] PASS
real 0m1.130s

$ grep -rnE "(import|require|from)[^;]*think[_-]?[Tt]ank" app backend src mobile harness scripts tools
(none)                                  # zero imports of think_tank from existing source

$ git status --short | grep -cE "^ M"
10                                      # owner's modified set, unchanged
```

## 4. P5-specific hard requirements (each with test citation)

| # | Requirement | Result | Test / evidence |
|---|---|---|---|
| 1 | **Eval as scripts** — `tt:eval`/`tt:gate` in `app/public/think-tank/package.json` only; gate fails on RMR >10% worse, overhead >target, or missing invariant test; <5 min | scripts present; gate PASS; 1.45 s / 1.13 s; root package untouched | `test/eval-gate.test.mjs`; §3 |
| 2 | **Invariant matrix auto-generation** — generated FROM tests; missing marker fails build | 12/12 covered; synthetic missing-marker test fails | `test/invariant-matrix.test.mjs`; §5 |
| 3 | **Export/import** — full export (doctrine+orders+cases+ledger), hash round-trip, forget cascade, no secrets | lossless hash; cascade 0 orphans; export secret-free | `test/portability.test.mjs`; §6 |
| 4 | **Retention/idle jobs** — idle+charging+bounded; owner-confirmed doctrine not deleted without notice | owner survives + notice; token-bounded; idempotent | `test/retention.test.mjs` |
| 5 | **Docs** — owner page states calibration reality (no promised timelines) + kill switch; study guide markdown | both exist | `HOW_THE_AGENT_LEARNS.md`, `STUDY_GUIDE.md` |
| 6 | **Full replay G25** — all phases' event types in one long replay, deterministic | identical hash across P0–P4 event kinds | `test/full-replay.test.mjs` |

## 5. Invariant matrix (auto-generated from tests, `buildMatrix`)
| Invariant | Covering test files |
|---|---|
| INV-01 | invariant-matrix, poison |
| INV-02 | evidence, reconciler |
| INV-03 | conflict, doctrine, orders |
| INV-04 | invariant-matrix |
| INV-05 | doctrine |
| INV-06 | orders, retrieval |
| INV-07 | eval-gate, reconciler, reflex |
| INV-08 | failopen, lens, reflex |
| INV-09 | invariant-matrix |
| INV-10 | invariant-matrix |
| INV-11 | portability |
| INV-12 | interruption, invariant-matrix |

Missing: none. `npm run tt:gate` fails if any row is empty (proved by the
synthetic missing-marker test).

## 6. Metrics (with denominators)
- Labeler agreement 30/30 = 100%; Skeptic PCY 7/20 = 35%; overhead 5,800/100,000 = 5.80%; RMR 0.900 → 0.567 (37.0% reduction); convene 12/100 = 12.0%; retrieval p95 2.421 ms @500.
- Export/import: 2 doctrine (1 owner + 1 inferred) round-trip hash-identical; malicious item rejected; inferred → candidate.
- Forget cascade: target + derived removed, 0 orphans, tombstone retained.
- Retention: owner doctrine survives with notice; non-owner stale pruned; token-bounded; idempotent.
- Tests: 178 total, 178 pass, 0 fail, 0 skipped. LLM/provider calls: 0.

## 7. Deviations and Target Change proposals
- **Model diversity (documented exception, §6.4):** offline; Skeptic shares `ScriptedProvider`.
- **Device checklist deferred:** §9.8/§9.9 require a device; offline P5 cannot run them (flag OFF). Marked DEFERRED in `DEFINITION_OF_DONE.md`.
- **Baseline:** no stored live baseline; `tt:gate` uses the current run as baseline. Re-baseline at Attach with >= 20 real tasks (§10.4).
- **In-memory caches** (Scout/hypothesis/muter/doctrine transients) persist at Attach (`RECONCILE_INVENTORY.md`).

## 8. Known issues and risks
- No UI (Brain/Stats/Case) yet — Attach-phase.
- `tt:gate` baseline is self-referential until a live baseline exists.
- Retention notices repeat each run until the owner acts (acceptable; owner-visible).
- Synthetic corpora, clearly labeled; live numbers require real tasks.

## 9. Owner actions required (FINAL BUILD GATE)
- Review this report, the metrics report, and `DEFINITION_OF_DONE.md`.
- `think_tank.enabled` remains **OFF**; nothing imports the module.
- **STOP.** The next step is the ATTACH PHASE, which requires separate owner
  authorization and begins with the deferred `RECON_CONFLICTS.md` C1 decision
  (module location).

## 10. Next step (blocked until owner authorization)
ATTACH PHASE — module location (C1), `AgentHooks` facade over the real
runtime/dispatcher/gate, IndexedDB adapter, gray-card UI, on-device smoke, owner
acceptance checklist. Not started.