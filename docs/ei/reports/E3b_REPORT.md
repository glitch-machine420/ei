# E3b — context assembler in shadow mode report

Branch `phase/e3-brain`. Gate tag `gate-e3b`. Ledger ids `E3-013…E3-015`.

## SPEC-MISSING, flagged to the owner

The inherited docs name thirteen R-CTX invariants (`docs/inherited/context/AUDIT.md` §5) and give
their status, but never define them as testable rules. `docs/ei/CONTEXT_SPEC.md` therefore states
a minimal set (C1–C10) derived from that table, and the budget numbers are proposals (D-027).
Both need the owner's confirmation before context.v2 can be switched on in a real prompt.

## What was built

| Task | What | Evidence |
|---|---|---|
| T1 | `docs/ei/CONTEXT_SPEC.md`: section order, C1–C10, budgets | `E3-013` |
| T2 | `src/context/assembler.ts`: seven sections, per-section budgets, deterministic truncation, untrusted delimiters, violation reporting; `src/context/budget.ts` (memory 600 / doctrine 400 per D-022) | `tests/context-shadow.test.ts` |
| T3 | `src/context/flags.ts` (`context.v2`, `context.v2.shadow`, both default off), `src/context/shadow.ts`, `src/context/runtime.ts`, one hook in `AgentRun.start()` | `E3-015` |
| T4 | 30 scripted turns, flag off vs on, through the mock harness | `E3-015` |
| T5 | Kill switch and fail-open | `tests/context-shadow.test.ts` |

## Proof

- **Legacy bytes identical.** 30 turns (ask / build / debug / blocked-escape / rejected-write),
  the provider-received payloads hash identically with the flag off and on (`toEqual` on the
  recorded byte strings, 30/30).
- **No added provider calls.** Same call count (30) in both runs.
- **Invariants.** Zero violations across all 30 turns; total tokens always ≤ 6000; rules never
  truncated; memory and DNA always inside `<untrusted source="memory"> … </untrusted>`; trimming
  never leaves a lone assistant turn at the front.
- **Latency overhead.** 0.177 ms/turn on the Pixel 8a-class node run (5.31 ms over 30 turns).
  This is the assembler's own cost, measured around the shadow call, not provider latency.
- **Traces.** `context.shadow` events appear only when the flag is on, carrying the redacted v2
  payload and diff stats (`legacyTokens`, `v2Tokens`, `deltaTokens`, per-section tokens,
  violations).
- **Kill switch.** An assembler that throws still returns the legacy payload and records an error
  event; with both flags off, nothing is built at all.

Test counts at the gate: `E3-013` typecheck exit 0; `E3-014` `npm test` 275 passed, 2 skipped
(the skip is `tests/snapshot-file.test.ts`, which only runs with `EI_SNAPSHOT` set).

## Honest notes

- `context.v2` on its own is refused in this phase: `shadowEnabled` treats it as a request to
  build the shadow payload, and nothing routes a v2 payload to a provider. Turning it on for real
  is a separate, owner-approved change.
- The shadow run in the test uses an empty brain in `runScript` (deps carry no store), so the
  memory section is empty there; the assembler and retrieval paths with records are covered by
  the invariant tests, and the runtime hook passes the real store when one is present.
- Real `count_tokens` calibration remains **UNVERIFIED** (no key). The estimator is `ceil(chars/4)`
  and is documented as conservative, not measured.

## UNVERIFIED / carry-forward

- Real token counts per provider (needs a key the owner will not expose).
- context.v2 sent for real (out of scope by the brief; needs an explicit GO).
- Memory injection into real prompts (also needs the GO).
