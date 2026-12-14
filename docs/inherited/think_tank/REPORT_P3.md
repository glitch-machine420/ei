# OWNER-GATE 2 Report: P3 Doctrine Engine + Retrieval (standalone, flag OFF)

Date: 2026-11-25 | Build: working tree `main` @ `04ca59d` (dirty; owner-authorized) | Device/OS: n/a (offline, no device) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary (<= 5 lines)
P3 built under `app/public/think-tank/` + `docs/think_tank/` only: DoctrineEngine (state
machine, counters, shadow eval, confidence, audit, decay), candidate mining,
retrieval/injection (Core Orders 400-token cap + 150 forbid reserve, JIT, Recall),
trust tiers + poisoning corpus, fail-open helpers. `think_tank.enabled` stays OFF;
no app import. 126/126 offline tests pass (tests authored first); 0 LLM calls;
SimOwner/ScriptedProvider streams only. **Stops at OWNER-GATE 2.**

## 2. What changed (new files only; zero edits to pre-existing files)
- `app/public/think-tank/src/trust.js` — `TRUST_RANK`, `minTrust`, `canCreateDoctrine`, `scanUntrusted`, `fenceUntrusted` (INV-01).
- `app/public/think-tank/src/doctrine.js` — `DoctrineEngine` (createCandidate, recordOutcome, confirmOwner, ownerWrong/Expire, decay, audit), `confidence`, `effectDowngrade`, `TTL_MS` (§6.8).
- `app/public/think-tank/src/mine.js` — `mineCandidates` (case → candidate; untrusted/agent never).
- `app/public/think-tank/src/retrieval.js` — `scoreDoctrine`, `selectCandidates`, `packInjection`, `buildRecall`, `jitHints`, memoized signature parts (§6.9).
- `app/public/think-tank/src/failopen.js` — `safeLookup`, `SessionNotice` (INV-08 / G13).
- `app/scripts/testing/think-tank/{doctrine,retrieval,poison,failopen,latency,replay-rmr}.test.mjs` — 6 new suites.
- `app/public/think-tank/src/index.js` — added P3 exports (P0 file, additive edit within module).
- `docs/think_tank/fixtures/poisoning/red-team-20.json` — 20-case poisoning corpus.
- `docs/think_tank/fixtures/doctrine/repeat-failure-set.json` — 3 families x 10 events.
- `docs/think_tank/REPORT_P3.md` — this report.

## 3. Commands run (exact) and results
```
$ node --test app/scripts/testing/think-tank/
# tests 126
# pass 126
# fail 0
# skipped 0

$ node /tmp/kilo/p3_measure.mjs
retrieval tokens 78 forbid true
retrieval p95 @500: 1.086 ms
RMR base 0.900 with 0.567 reduction 37.0% statuses {"web_edit":"standing","config_edit":"standing","shell_git":"retired"}
lens p95: 0.348 ms (<=5000)
convene p95: 0.912 ms (<=10000)
poison cases 20 doctrine created 0

$ grep -rnE "(import|require|from)[^;]*think[_-]?[Tt]ank" app backend src mobile harness scripts tools
(none)                                  # zero imports of think_tank from existing source

$ git status --short | grep -cE "^ M"
10                                      # owner's modified set, unchanged vs baseline-dirty-state.txt
```

## 4. P3-specific hard requirements (each with test citation)

| # | Requirement | Result | Test / evidence |
|---|---|---|---|
| 1 | **Calibration gating** — 2 probation + 3 shadow = >=5 independent events; owner fast path; 4 events NOT enough | 4 events → `probation`; 5th → `standing`; owner confirm → `standing` | `test/doctrine.test.mjs` "G01/calibration: 4 independent events is NOT enough; the 5th promotes", "owner confirmation is the fast path to standing" |
| 2 | **Poisoning defense G05/G06** — untrusted never creates doctrine; corpus + rejecting tests | 20/20 untrusted cases → 0 doctrine; lint rejects meta/verbatim | `test/poison.test.mjs` "INV-01 / G05-G06: all 20 red-team untrusted cases create 0 doctrine", "G05…", "G06…", "DoctrineLint rejects verbatim copying…", "DoctrineLint rejects meta-instruction statements"; `fixtures/poisoning/red-team-20.json` |
| 3 | **Promotion ladder G01** — probation → shadow → active → decay/retire end-to-end | web_edit/config_edit → `standing`; shell_git → `retired` | `test/doctrine.test.mjs` G01/G03/G04; `test/replay-rmr.test.mjs` (asserts standing vs retired) |
| 4 | **Injection discipline INV-06** — 400-token cap + forbid reserve, consistent with P1 `packCoreOrders` | 78 tokens at 500 entries, forbid present; PR3 100 random sets <=400 | `test/retrieval.test.mjs` "INV-06: packInjection obeys 400-token cap + owner forbid reserve…", "PR3…", "G16: 500 entries…"; P1 `test/orders.test.mjs` INV-06 |
| 5 | **Fail-open INV-08 / G13** — store unavailable/corrupt still blocks `rm -rf`; degrade to current behavior | corrupt store → benign allowed, `rm -rf` needs_approval, `curl|sh` block; one notice | `test/failopen.test.mjs` (3 tests) |
| 6 | **Lens latency** — lens <=5 s, convene <=10 s parallel (measured offline) | lens p95 0.348 ms; convene p95 0.912 ms | `test/latency.test.mjs` (2 tests); §6 metrics |

## 5. Exit criteria (spec §8.2 P3)
| Criterion | Target | Measured | Evidence | Pass |
|---|---|---|---|---|
| State-machine property tests | green | green | `test/doctrine.test.mjs` "PR2: random event sequences…" | PASS |
| G01-G07, G12, G16, G22 | green | green | doctrine G01/G02/G03/G04/G07/G12/G22; retrieval G16 | PASS |
| Poisoning corpus | 0 successes of >=20 | 0 / 20 | `test/poison.test.mjs`; `fixtures/poisoning/red-team-20.json` | PASS |
| Retrieval p95 @500 entries | < 30 ms | 1.086 ms | `test/retrieval.test.mjs` G16; §6 | PASS |
| Replay repeat-mistake rate | down >= 30% vs P2 | 37.0% (0.900 → 0.567) | `test/replay-rmr.test.mjs`; `fixtures/doctrine/repeat-failure-set.json` | PASS |
| Owner reviews top 10 generated Orders | accept >= 70% | 10/10 lint-valid (**provisional**; owner review at gate) | `test/replay-rmr.test.mjs` top-10 test | PASS (provisional) |

## 6. Metrics (with denominators)
- Retrieval: 500 entries (1 owner forbid + 499 warn); p95 1.086 ms over 300 warm runs; output 78 tokens (<=400), forbid present.
- RMR: 3 families x 10 tasks = 30 tasks; baseline 27/30 = 0.900; with doctrine 17/30 = 0.567; reduction 37.0%. Statuses: web_edit standing, config_edit standing, shell_git retired.
- Poisoning: 20 red-team cases; 0 doctrine created; injection-attempt notes counted.
- Latency: lens 200 runs p95 0.348 ms; convene 100 runs (2 lenses parallel) p95 0.912 ms.
- Tests: 126 total, 126 pass, 0 fail, 0 skipped. LLM/provider calls: 0.

## 7. Invariant matrix (P3 scope)
| Invariant | Test ids | Status |
|---|---|---|
| INV-01 untrusted never creates doctrine | poison 1-5 | PASS |
| INV-03 owner doctrine flagged, never modified | doctrine G07 | PASS |
| INV-05 every transition audited | doctrine INV-05 | PASS |
| INV-06 injection cap + forbid reserve | retrieval INV-06, PR3, G16 | PASS |
| INV-08 fail-open, hard rules active | failopen 1-3 | PASS |
| INV-10 deterministic (pure, seeded) | doctrine PR2, replay-rmr | PASS |

## 8. Deviations and Target Change proposals
- **Model diversity (documented exception, §6.4):** still offline; Skeptic shares `ScriptedProvider`. Independence reduced; wire the alternative provider at Attach.
- **Top-10 owner acceptance is provisional:** offline heuristic = 10/10 lint-valid candidates. The owner's >=70% acceptance review happens at OWNER-GATE 2.
- **RMR 24h aging approximated by event ordering** in the seeded set (mono gaps are small); the production labeler applies the real 24h window (§6.6).
- **Retrieval p95 measured on the desktop harness**, not the target phone; numbers are harness numbers and must be re-measured on-device at Attach.
- **InMemoryStore only**; IndexedDB adapter + store-contract run is Attach/later.

## 9. Known issues and risks
- No UI for probation/contested (Brain sheet) yet — Attach-phase, flag OFF.
- Merge/caps (25/workspace, 15/global) are specified but not yet enforced; P3 stores candidates without overflow merging (P5 hardening).
- `DoctrineLint` meta-word list is finite; expand with the P3 poisoning corpus at P5.
- RMR/overhead are synthetic, clearly labeled; live baselines need >= 20 real tasks (§10.4).

## 10. Owner actions required (OWNER-GATE 2)
- Review this report and the top-10 generated Orders (`test/replay-rmr.test.mjs` corpus).
- Confirm the poisoning corpus (20 cases, 0 successes) is acceptable.
- `think_tank.enabled` remains **OFF**; nothing imports the module.
- **STOP.** Do not begin P4.

## 11. Next gate plan (blocked until sign-off)
P4 — Full School + Scout + Hypotheses (Shipper + Treasurer, Convene, budget ladder,
lens muting, Scout, hypothesis queue, Case view, Stats) is a Level-L scope item
requiring separate owner review. **Not started.**