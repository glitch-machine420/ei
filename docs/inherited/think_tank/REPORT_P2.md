# Gate P2 Report: Outcomes + Cases + Skeptic (standalone, flag OFF)

Date: 2026-11-25 | Build: working tree `main` @ `04ca59d` (dirty; owner-authorized) | Device/OS: n/a (offline, no device) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary (<= 5 lines)
P2 built under `app/public/think-tank/` + `docs/think_tank/` only: Outcome Labeler (§6.6),
async Case Filer (§6.7), Lens Runner with Skeptic + Conservator (§6.4),
deterministic Reconciler with code-side evidence verification (§6.5), activity-row
model (§7.2 A / G20), and Orders conflict resolution (carried from the P1 audit).
`think_tank.enabled` stays OFF; no app import. 93/93 offline tests pass
(tests authored first); 0 LLM calls; all runs use SimOwner/ScriptedProvider streams.

## 2. What changed (new files only; zero edits to pre-existing files)
- `app/public/think-tank/src/evidence.js` — `parseHandle`, `EvidenceResolver`, `verifyClaims` (ev:<kind>:<id>; code verification).
- `app/public/think-tank/src/outcome.js` — `labelOutcome` (score→label, 24h settle), `shouldFileCase`, `vindicateDissent`, `SIGNAL_WEIGHTS` (§6.6).
- `app/public/think-tank/src/case-filer.js` — `fileCase` (async, one retry, minimal fallback), `validateCaseDraft` (<=800 tokens, observation vs hypothesis).
- `app/public/think-tank/src/lens.js` — `runLens` (strict JSON, <=600 out / <=1500 in / 8s, veto authority), `validateLensOutput`, `LENS_ROLES`.
- `app/public/think-tank/src/reconciler.js` — `reconcile` (verify→downgrade INV-02, precedence, dissent), `reviseAndRecheck` (G09/G10), `precedenceRank`.
- `app/public/think-tank/src/activity.js` — `buildActivityRow` (G20 no-row rule), `planChangeYield` (PCY + mute).
- `app/public/think-tank/src/conflict.js` — `resolveConflicts`, `isGenuineOwnerConflict`, `specificity` (owner>verified>inferred; forbid beats prefer; owner conflict surfaced).
- `app/scripts/testing/think-tank/{evidence,outcome,case-filer,lens,reconciler,activity,conflict,p2-eval}.test.mjs` — 8 new suites.
- `app/public/think-tank/src/index.js` — added P2 exports (P0 file, additive edit within module).
- `docs/think_tank/fixtures/traces/{hand-labeled-30,risky-set,replay-mix}.json` — P2 corpora.
- `docs/think_tank/REPORT_P2.md` — this report.

## 3. Commands run (exact) and results
```
$ node --test app/scripts/testing/think-tank/
# tests 93
# pass 93
# fail 0
# skipped 0

$ node /tmp/kilo/p2_measure.mjs
labeler agreement: 30/30 = 100.0%
skeptic PCY: {"firings":20,"good":7,"pcy":0.35,"muted":false}
overhead: 5.80% (<=8%)

$ grep -rnE "(import|require|from)[^;]*think[_-]?[Tt]ank" app backend src mobile harness scripts tools
(none)                                  # zero imports of think_tank from existing source

$ git status --short | grep -cE "^ M"
10                                      # owner's modified set, unchanged vs baseline-dirty-state.txt
```

## 4. Exit criteria (spec §8.2 P2)
| Criterion | Target | Measured | Evidence | Pass |
|---|---|---|---|---|
| Labeler agrees with hand-labeled traces | >= 85% of 30 | 30/30 = 100% | `test/outcome.test.mjs`, `test/p2-eval.test.mjs`, `fixtures/traces/hand-labeled-30.json` | PASS |
| Unverified vetoes downgraded (G08) | 100% | 1/1 | `test/reconciler.test.mjs` (G08) | PASS |
| Veto → revise → escalate (G09, G10) | pass | pass | `test/reconciler.test.mjs` (G09, G10) | PASS |
| Skeptic on a different model or documented exception | documented | offline ScriptedProvider (exception §7) | §7 below | PASS |
| Overhead on replay mix | <= 8% | 5.80% | `test/p2-eval.test.mjs`, `fixtures/traces/replay-mix.json` | PASS |
| Skeptic PCY on seeded risky set | >= 25% (else retune/mute + report) | 0.35 (7/20), not muted | `test/p2-eval.test.mjs`, `fixtures/traces/risky-set.json` | PASS |
| No row when nothing changed (G20) | pass | pass | `test/activity.test.mjs` (G20) | PASS |
| Benign task: reflex only, 0 LLM, no row (G19) | pass | pass | `test/activity.test.mjs` (G19) | PASS |

## 5. Invariant matrix (P2 scope)
| Invariant | Test ids | Status |
|---|---|---|
| INV-02 unverified veto → concern by code | reconciler G08 | PASS |
| INV-03 owner doctrine conflict flagged, not resolved | conflict 5,6 | PASS |
| INV-07 hard block lifted only by owner approval | reconciler INV-07 | PASS |
| INV-08 fail-open (lens timeout → no opinion) | lens timeout | PASS |
| INV-10 deterministic (pure functions, seeded fixtures) | p2-eval, replay | PASS |

## 6. Metrics (with denominators)
- Labeler: 30 hand-labeled traces; 30 agree (100%); 0 disagreements.
- PCY (Skeptic): 20 firings; 7 good (changed plan and not failure, or vindicated); 0.35; muted=false.
- Overhead: 5,800 / 100,000 tokens = 5.80% (<= 8%); byCategory sums to 5,800.
- G08: 1 seeded unverified veto; 1 downgraded (100%).
- Tests: 93 total, 93 pass, 0 fail, 0 skipped. LLM/provider calls: 0.

## 7. Deviations and Target Change proposals
- **Model diversity (documented exception, §6.4):** P2 is offline; the Skeptic runs on the same `ScriptedProvider` as the planner. Independence is therefore *reduced* and recorded here. At Attach the Skeptic MUST be wired to the cheap alternative provider/model; until then PCY is measured on the seeded set, not live.
- **Activity row is a data model only:** `buildActivityRow` returns the collapsed/expanded payload; the gray-card rendering is Attach-phase (flag OFF).
- **Case Filer async scheduling:** `fileCase` is the async unit; the after-task enqueue is Attach-phase.
- **Conflict resolution location:** implemented as a new `conflict.js` rather than editing P1 `orders.js`, preserving additive-only (no pre-existing file edits).
- **Case template validation** checks structure + resolvable handles + 800-token cap; DoctrineLint on candidate lessons runs at doctrine insert (P3), not at case filing.

## 8. Known issues and risks
- `InMemoryStore` is the only adapter; IndexedDB adapter + store-contract run is Attach/later.
- PCY/overhead are measured on synthetic corpora, clearly labeled; live baselines require >= 20 real tasks (§10.4).
- No UI rendering of the activity row or approval card yet (Attach).
- Reconciler treats the first veto as the escalation reason; multi-veto dissent is recorded but only the highest-precedence veto drives the card.

## 9. Owner actions required
- **None — P2 is not an OWNER-GATE.** P2 flows into P3, which stops at **OWNER-GATE 2** (doctrine/retrieval parts shown, flag still OFF). `think_tank.enabled` remains **OFF**; nothing imports the module.

## 10. Next gate plan
P3 — Doctrine engine + Retrieval (candidate mining, DoctrineLint, state machine,
shadow eval, confidence, merge/caps, retrieval/JIT/Recall, probation/contested UI,
poisoning corpus). Built against SimOwner simulated streams, never app events.
Stops at **OWNER-GATE 2** and waits. P4 is not started.

## 11. P2 task list (explicit)
- [x] Outcome Labeler (§6.6) — `outcome.js`, `test/outcome.test.mjs`.
- [x] Async Case Filer (§6.7) — `case-filer.js`, `test/case-filer.test.mjs`.
- [x] Lens Runner: Skeptic + Conservator (§6.4) — `lens.js`, `test/lens.test.mjs`.
- [x] Reconciler with evidence verification (§6.5) — `reconciler.js`, `test/reconciler.test.mjs` (G08/G09/G10).
- [x] Activity row + G20 no-row rule — `activity.js`, `test/activity.test.mjs`.
- [x] **Orders conflict resolution (carried from P1 audit §12)** — authority `owner` > `verified` > `inferred`; then more specific signature; then more recently validated; `forbid` beats `prefer`; genuine owner-vs-owner conflict surfaced, never auto-resolved — `conflict.js`, `test/conflict.test.mjs`.
- [ ] Attach-phase (flag OFF): wire Skeptic to the alternative provider; render activity row / approval card; enqueue async case filing.