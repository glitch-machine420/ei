# ei — context v2 specification (E3b, reconciled in E4 Task 0)

## Source and status

In E3b this file flagged **SPEC-MISSING**: the inherited copies named R-CTX-1…13 but did
not define them as testable rules. In E4 Task 0 the real definitions were looked up
**read-only** in `/home/prp/Documents/Matey` (only `git show`, `git ls-tree`, `git log`, no
checkout/switch/stash/reset):

- `docs/context/AUDIT.md` (P0 audit status table, P1/P2 status updates) on HEAD `46d6089`
- branch `context/p0-audit` (`cbf94fc`), `context/p1-interfaces` (`7db4fee`),
  `context/p2-assembly` (`dd31b5b`)
- the context-v2 implementation on those branches (`neutral-message.js`, `token-budget.js`,
  `assembler.js`, `epoch-logger.js`, tests) which fixes the operational meaning of several
  invariants.

**The real definitions are authoritative.** The earlier minimal C1–C10 set is kept below only
as history; every difference is recorded in the reconciliation table. Evidence: ledger row
`E4-005`.

## The real R-CTX invariants (as defined in Matey docs/context + context/p2-assembly)

| ID | Real definition (operational) |
|---|---|
| R-CTX-1 | Prefix stability. Layers [1] system, [2] tools, [3] project docs (`projectMd`) are byte-stable within an epoch. Prefix changes only on the closed 5-cause list: `mode-switch`, `provider-or-model-switch`, `tool-set-toggle`, `project-md-edit`, `prompt-version-bump`. `epochHash` = sha256 over the serialized [1]+[2]+[3]; every prefix change has a logged cause. |
| R-CTX-2 | Cache boundary. Dynamic retrieval/time never enters the prefix; a perturbation test mutates dynamic inputs and proves [1]–[3] hash strictly equal; no timestamp/ISO date/13-digit epoch in stable-prefix layers; canonical JSON with sorted keys. |
| R-CTX-3 | Compaction preserves verbatim survivors (hash-matched). |
| R-CTX-4 | Every `tool_use`/`tool_result` pair stays valid across compaction and truncation. |
| R-CTX-5 | Untrusted content lives only inside the code-enforced delimiter (Tier A); `retrieved`, `history`, `userMessage` are `isTrusted=false` and `validate()` enforces it; assembler wraps untrusted chunks in `<untrusted_data source="…">`; injection Tier A score zero-tolerance on the 20-case corpus. |
| R-CTX-6 | Token counts are tokenizer-accurate and calibrated (primary o200k_base tokenizer; `chars/4` only as an emergency fallback if the tokenizer throws; never as the definition). `TokenBudget.calibrate()` uses real provider usage / count endpoint as the only ground truth; HarnessMock is never ground truth; drift blocking at >10% over 20 samples; the owner-approved calibration run was blocked (no key) so UNVERIFIED. |
| R-CTX-7 | Budgets are refused/pre-truncated in code before send (ceiling + per-call + window), never delegated to the model; closed stop-reason taxonomy (`budget`, `max-steps`, `stagnation`, `approval-timeout`, `error`, `completed`); window sizes UNVERIFIED use a conservative fallback. |
| R-CTX-8 | Shadow first: v2 assembles beside the legacy baseline and the baseline is what gets sent; per-call diff is logged (token counts/diffs, not message text); a spy test proves the v2 payload never reaches `routeRequest`; epoch log has only hashes/counts/cause/timestamps. |
| R-CTX-9 | Eval delta gate before promotion, pre-registered: golden 25 tasks × 3 repeats × 2 variants = 150 runs/wave; task-success non-inferiority −5pp at 95% Wilson CI; tokens/successful-task ≥10% reduction with 95% bootstrap CI lower bound >0; approval violations 0; correct-resume ≥95%; context-rot recall delta ≥ −2pp; one variable changed at a time; never "no regression" from small n. |
| R-CTX-10 | Resume is idempotent (no duplicated side effects): full checkpoint (plan, scratchpad, ledger, pending approval, model config, side-effect journal) + idempotent resume; correct-resume rate after forced kills. |
| R-CTX-11 | Inspector honesty: every call has a manifest (hashes, refs, counts, stop reason; secrets redacted per R-CTX-13); 0 calls missing a manifest; inspector number equals manifest value; manifest tokens within calibrated margin of provider usage. |
| R-CTX-12 | Visible memory: the four sources PROJECT.md, scratchpad, ledger, compacted summary are viewable and editable (layer slots `projectMd`, `scratchpad`, `summary`). |
| R-CTX-13 | Secrets never enter assembled context (canary test); shadow/epoch logs store hashes/counts/cause/timestamps only; manifest redaction. |

## Reconciliation of ei's earlier C1–C10 with the authoritative definitions

| ei C-item | Maps to | Difference vs the real definition (authoritative) |
|---|---|---|
| C1 Prefix stability (sections 1–2 byte-identical per mode) | R-CTX-1, R-CTX-2 (partial) | Real covers three prefix layers [1] system, [2] tools, [3] project docs (`projectMd`), not only rules+mode; real requires the closed 5-cause epoch list, a logged cause per change and `epochHash` over [1]–[3]. ei C1 has none of those and no [3] slot. |
| C2 Rules never displaced | — | Extra ei invariant with no R-CTX number. |
| C3 Untrusted data wrapped in delimiters | R-CTX-5 (partial) | Real marks `retrieved`, `history`, `userMessage` as untrusted (`isTrusted=false`), enforces it in `validate()`, uses `<untrusted_data source="…">`, and requires zero-tolerance Tier A injection score. ei C3 wraps memory/DNA/library/file/tool text in `<untrusted source="…">` and does not mark history/userMessage untrusted. |
| C4 Budgets + deterministic truncation | R-CTX-7 (partial) | Real requires refusal/pre-truncation in code across ceiling + per-call + window, closed stop reasons and never delegating to the model. ei C4 has per-section token budgets and a truncation order only; its budgets are proposals, not from any inherited number. |
| C5 Conversation validity (user/assistant pairs) | R-CTX-4 (partial) | Real requires every `tool_use`/`tool_result` pair to stay valid across compaction and truncation, not merely user/assistant pairing. |
| C6 Conservative estimate `ceil(chars/4)` | R-CTX-6 conflict | **Direct conflict.** Real says tokenizer-accurate and calibrated, never chars/4 as the definition. ei has no tokenizer; calibration stays UNVERIFIED (needs a provider key). |
| C7 Budget enforced before send (`total <= 6000`) | R-CTX-7 (partial) | Real enforces ceiling + per-call + window and has a closed stop-reason taxonomy; ei only checks total ≤ 6000. |
| C8 Shadow first | R-CTX-8 | Matches in intent. Real additionally logs hashes/counts/cause only (no message text); ei's `context.shadow` trace carries the redacted v2 payload text/diff stats. |
| C9 Secrets (trace redaction of shadow payload) | R-CTX-13 (partial) | Real requires a canary test that a planted key never enters assembled context and logs store no message text; ei C9 only passes the shadow payload through trace redaction and has no context canary test. |
| C10 Fail-open | — | Extra ei invariant with no R-CTX number. |
| (missing) | R-CTX-3 Compaction verbatim survivors | Not in C1–C10 and not implemented (no compaction in E3b). |
| (missing) | R-CTX-9 Eval delta gate | Not in C1–C10; pre-registration exists only in the Matey plan, not executed. |
| (missing) | R-CTX-10 Resume idempotency | Not in C1–C10. |
| (missing) | R-CTX-11 Inspector manifests | Not in C1–C10; ei logs shadow diff stats but has no per-call manifest with hashes/stop reason. |
| (missing) | R-CTX-12 Visible memory (PROJECT.md, scratchpad, ledger, summary) | Not in C1–C10; ei has brain DNA/memory views but no four-source layer slots. |
| (layer order) | Real 9-layer order: system, tools, projectMd, summary, scratchpad, retrieved, history, dynamic, userMessage | ei's 7 sections are rules, mode, plan, workspace, dna, memory, conversation. Different model. |

## What this means for context.v2

- context.v2 and memory injection remain **OFF**; nothing was switched on.
- The real definitions make the C6 estimator and the missing R-CTX-9/10/11/12 items explicit
  gaps. They are out of E4 scope (library/brain bridge); they are carried forward honestly
  in PROGRESS.
- The earlier C1–C10 text is superseded by this reconciliation for any future context work.
  No budget number came from the inherited spec except memory 600 (FOUNDER_MVP_v2 §4.5,
  D-022); the rest remain proposals recorded in D-027.

## ei's seven sections (unchanged implementation in E3b)

| # | section | contents | source |
|---|---|---|---|
| 1 | `rules` | system rules and safety invariants | code, never memory |
| 2 | `mode` | the active mode (ask / plan / build) and what it permits | `src/agent/modes.ts` |
| 3 | `plan` | plan state and the approved step list, or "no plan" | run state |
| 4 | `workspace` | workspace brief: root name, scope, file count | workspace layer |
| 5 | `dna` | Project DNA lines with their source ids | `src/brain/dna.ts` |
| 6 | `memory` | retrieved records with ids, status and evidence refs | `src/brain/retrieve.ts` |
| 7 | `conversation` | the turn window, oldest first | run state |

Budgets (proposals, not inherited) remain: total 6000, rules 1200, mode 300, plan 600,
workspace 400, dna 600, memory 600, conversation remainder.
