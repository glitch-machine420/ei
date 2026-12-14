# OWNER-GATE 3 Report: P4 Full School + Scout + Hypotheses (standalone, flag OFF)

Date: 2026-11-25 | Build: working tree `main` @ `04ca59d` (dirty; owner-authorized) | Device/OS: n/a (offline, no device) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary (<= 5 lines)
P4 built under `app/public/think-tank/` + `docs/think_tank/` only: Convene orchestration,
budget governor ladder (Green/Yellow/Orange/Red + overhead warn/tighten), lens
muting (PCY <15% over >=20), Scout (patience >=3, once/day, 30-day dismissal,
owner-accept), hypothesis queue (read-only, <=2000 tokens, idle+charging+learning),
Case view + Stats data layers. `think_tank.enabled` stays OFF; no app import.
156/156 offline tests pass (tests authored first); 0 LLM calls; SimOwner only.
**Stops at OWNER-GATE 3.**

## 2. What changed (new files only; zero edits to pre-existing files)
- `app/public/think-tank/src/budget-governor.js` — `BudgetGovernor`, `ladderState`, `overheadState` (§6.10).
- `app/public/think-tank/src/muting.js` — `LensMuter` (PCY <15% over >=20 → muted; excluded from convene).
- `app/public/think-tank/src/scout.js` — `Scout`, `extractPattern` (>=3 support, once/day, 30-day suppression, owner-accept, never writes doctrine).
- `app/public/think-tank/src/hypothesis.js` — `HypothesisQueue`, `MAX_SCRIPTED_TOKENS` (read-only, idle+charging+learning, no share).
- `app/public/think-tank/src/case-view.js` — `buildCaseView` (events + lenses + dissent + signals + outcome).
- `app/public/think-tank/src/stats.js` — `computeStats` (repeat mistakes, interruptions, rollbacks, extra cost).
- `app/public/think-tank/src/convene.js` — `convene` (parallel lenses, ladder + muting, reconcile).
- `app/scripts/testing/think-tank/{budget-governor,muting,scout,hypothesis,stats-case,convene-rate,replay-p4}.test.mjs` — 7 new suites.
- `app/public/think-tank/src/index.js` — added P4 exports (P0 file, additive edit within module).
- `docs/think_tank/fixtures/mixed/mixed-tasks.json` — 100-task realistic mixed corpus.
- `docs/think_tank/RECONCILE_INVENTORY.md` — added P3/P4 stateful-cache section.
- `docs/think_tank/REPORT_P4.md` — this report.

## 3. Commands run (exact) and results
```
$ node --test app/scripts/testing/think-tank/
# tests 156
# pass 156
# fail 0
# skipped 0

$ node /tmp/kilo/p4_measure.mjs
tasks 100 tiers {"reflex":55,"lens":33,"convene":12} convened 12 rate 12.0%
overhead 5.80%
scout accept 5/10 50% rationale recorded true
muted ["skeptic"] skeptic excluded true

$ grep -rnE "(import|require|from)[^;]*think[_-]?[Tt]ank" app backend src mobile harness scripts tools
(none)                                  # zero imports of think_tank from existing source

$ git status --short | grep -cE "^ M"
10                                      # owner's modified set, unchanged vs baseline-dirty-state.txt
```

## 4. P4-specific hard requirements (each with test citation)

| # | Requirement | Result | Test / evidence |
|---|---|---|---|
| 1 | **Convene rate** <=15% on a realistic mixed corpus (not only crafted triggers) | 12/100 = 12.0% (reflex 55 / lens 33 / convene 12) | `test/convene-rate.test.mjs`; `fixtures/mixed/mixed-tasks.json` |
| 2 | **Overhead** <=8% (warn 12% / tighten 15% ladder holds) | 5.80%; ladder ok/warn/tighten at 6/12/15% | `test/convene-rate.test.mjs`, `test/budget-governor.test.mjs` |
| 3 | **Scout patience** — nothing until >=3 supporting events; 2 events -> no suggestion | 2 events -> null; 3rd -> suggestion | `test/scout.test.mjs` "SCOUT PATIENCE: 2 supporting events produce NO suggestion; the 3rd does" |
| 4 | **Suggestion quality** — SimOwner accepts >=40% of first 10, rationale recorded; PCY mute drives a real mute | 5/10 = 50%; rationale recorded; skeptic muted and excluded | `test/scout.test.mjs` "SUGGESTION QUALITY…", `test/muting.test.mjs` "an actual mute removes the lens…" |
| 5 | **Hypothesis constraints** — no A/B on owner code, no always-on spend, no cross-user sharing (§8.3) | scripted_check read-only + <=2000 + idle/charging/learning; natural observe-only; no share surface | `test/hypothesis.test.mjs` (5 tests) |
| 6 | **Stats/Case data layer** from recorded events only; G25 replay holds with P4 event types | deterministic stats; case view joins; replay hash identical | `test/stats-case.test.mjs`, `test/replay-p4.test.mjs` |

## 5. Exit criteria (spec §8.2 P4)
| Criterion | Target | Measured | Evidence | Pass |
|---|---|---|---|---|
| Convene rate | <= 15% | 12.0% | `test/convene-rate.test.mjs` | PASS |
| Overhead | <= 8% | 5.80% | `test/convene-rate.test.mjs` | PASS |
| G11 budget ladder | green | green | `test/budget-governor.test.mjs` | PASS |
| G17 Scout patience | green | green | `test/scout.test.mjs` | PASS |
| G23 interruptions | green | green (P1 suite) | `test/interruption.test.mjs` | PASS |
| Scout >=3 events | green | green | `test/scout.test.mjs` | PASS |
| Owner accepts >=40% of first 10 | >= 40% | 50% (SimOwner) | `test/scout.test.mjs` | PASS |
| Hypotheses within constraints | green | green | `test/hypothesis.test.mjs` | PASS |

## 6. Metrics (with denominators)
- Mixed corpus: 100 tasks; tiers reflex 55 / lens 33 / convene 12; convened 12; rate 12.0%.
- Overhead: 5,800 / 100,000 tokens = 5.80% (<=8%); ladder ok/warn/tighten at 6/12/15%.
- Scout: 10 patterns x 3 events; SimOwner accepted 5/10 = 50%; accept rationale recorded.
- Muting: skeptic 20 firings, PCY 0.0% -> muted; excluded from the convene role set.
- Tests: 156 total, 156 pass, 0 fail, 0 skipped. LLM/provider calls: 0 (ScriptedProvider only).

## 7. Invariant matrix (P4 scope)
| Invariant | Test ids | Status |
|---|---|---|
| INV-04 budget ladder honored / per-call caps | budget-governor G11 | PASS |
| INV-10 deterministic replay with P4 events | replay-p4 G25 | PASS |
| INV-12 interruption budget (unchanged) | interruption G23 (P1) | PASS |
| INV-01 Scout never creates doctrine | scout "never writes doctrine" | PASS |

## 8. Deviations and Target Change proposals
- **Model diversity (documented exception, §6.4):** still offline; lenses share `ScriptedProvider`. Independence reduced; wire the alternative provider at Attach.
- **Data layers only:** Case view and Stats are data-layer; gray-card UI is Attach-phase.
- **In-memory caches:** Scout buffers, hypothesis queue, and muting stats are per-process; persist/rebuild at Attach (see `RECONCILE_INVENTORY.md` P3/P4 cache section).
- **Convene rate measured on a declarative mixed corpus** with ScriptedProvider; re-measure live at Attach.
- **G17/G23** reuse the P1 interruption suite and the P4 Scout suite; no new UI.

## 9. Known issues and risks
- No UI rendering (Brain sheet, Stats tab, Case view) yet — Attach-phase, flag OFF.
- Scout pattern extraction is phrase-based (don't/never/always/instead/stop); expand with the owner-message corpus at P5.
- Hypothesis queue is not persisted; a process kill loses open hypotheses (Attach: `tt_hypothesis`).
- Convene/overhead numbers are synthetic, clearly labeled; live baselines need >= 20 real tasks (§10.4).

## 10. Owner actions required (OWNER-GATE 3)
- Review this report and the P4 metrics (convene 12%, overhead 5.8%, Scout 50% accept).
- Confirm the Scout/hypothesis constraints and the cache-reconcile plan in `RECONCILE_INVENTORY.md`.
- `think_tank.enabled` remains **OFF**; nothing imports the module.
- **STOP.** Do not begin P5.

## 11. Next gate plan (blocked until sign-off)
P5 — Evals in CI + Portability (`think-tank-eval`, regression gate, export/import,
forget cascade, retention/idle jobs, docs) is a Level-M scope item requiring
separate owner review. **Not started.**