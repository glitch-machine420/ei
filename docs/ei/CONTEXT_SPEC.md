# ei — context v2 specification (E3b)

**SPEC-MISSING.** The inherited docs (`docs/inherited/context/AUDIT.md` §5, `PROPOSED-PLAN.md`)
name thirteen R-CTX invariants and give their status, but nowhere in `docs/inherited/` are they
defined as rules an implementation can be checked against. The minimal set below is derived from
that table plus the audit's layer table, and it is what this phase implements. It needs the
owner's confirmation before context.v2 can be switched on in real prompts.

## Sections, in fixed order

| # | section | contents | source |
|---|---|---|---|
| 1 | `rules` | system rules and safety invariants | code, never memory |
| 2 | `mode` | the active mode (ask / plan / build) and what it permits | `src/agent/modes.ts` |
| 3 | `plan` | plan state and the approved step list, or "no plan" | run state |
| 4 | `workspace` | workspace brief: root name, scope, file count | workspace layer |
| 5 | `dna` | Project DNA lines with their source ids | `src/brain/dna.ts` |
| 6 | `memory` | retrieved records with ids, status and evidence refs | `src/brain/retrieve.ts` |
| 7 | `conversation` | the turn window, oldest first | run state |

## Invariants (checked by `tests/context-assembler.test.ts`)

- **C1 Prefix stability.** Sections 1 and 2 are byte-identical for the same mode for the life of a
  session. Nothing time-derived, random, or turn-specific may enter them.
- **C2 Rules are never displaced.** No budget pressure or truncation order may remove or shorten
  the `rules` section. If the rules alone exceed the total budget, the assembler returns a
  violation and the caller must fall back to the legacy payload.
- **C3 Untrusted data is data.** Memory text, library text, file content and tool output are
  wrapped in explicit delimiters, labelled `untrusted`, and never merged into `rules` or `mode`.
  Nothing outside the delimiter is allowed to reference it as an instruction.
- **C4 Budgets and deterministic truncation.** Every section has a token budget; truncation runs in
  a fixed priority (conversation first, then memory, then DNA, then workspace, then plan) and is
  deterministic for the same input.
- **C5 Conversation validity.** Trimming the conversation keeps user/assistant pairs together;
  a lone assistant message is never left at the start of the window.
- **C6 Conservative estimate.** Tokens are estimated as `ceil(chars / 4)`. Real `count_tokens`
  calibration is **UNVERIFIED** (needs a provider key).
- **C7 Budget enforcement before send.** `totalTokens <= total budget` always holds, checked
  before the payload is handed to the caller.
- **C8 Shadow first.** With `context.v2` off, nothing changes. With `context.v2.shadow` on, the v2
  payload is built beside the legacy one and logged redacted; the legacy payload is still the one
  sent. `context.v2` on its own is refused in this phase.
- **C9 Secrets.** The shadow payload written to traces passes the trace recorder's redaction.
- **C10 Fail-open.** Any exception in the assembler leaves the legacy path running, and the
  failure is recorded as a trace event rather than thrown.

## Budgets

| budget | tokens | source |
|---|---|---|
| total | 6000 | proposal, not from the spec |
| rules | 1200 | proposal |
| mode | 300 | proposal |
| plan | 600 | proposal |
| workspace | 400 | proposal |
| dna | 600 | proposal |
| memory | 600 | FOUNDER_MVP_v2 §4.5 (D-022) |
| conversation | remainder | derived |

These are proposals with no inherited number behind them; they are recorded as D-027.
