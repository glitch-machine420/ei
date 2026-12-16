# ei — Unified Audit & Implementation Plan

**Date:** consolidated from six independent audits (code architecture, docs/program review,
blockers-and-unlocks, intelligence-opportunity, user-flow trace, competitive analysis).
**Scope:** read-only audit of `src/`, `android/`, `docs/` at HEAD of `feature/ei-redesign`.
**Purpose:** one document that replaces the six audits: what ei is, what's broken, what's
built-but-unwired, what to build first, and the most efficient order to build it in.

---

## 0. Executive summary

ei is a privacy-hardened, rigorously-tested **skeleton** wrapped around an agent that is
currently **one stateless LLM call**. The defining trait of the codebase is the gap between
what exists and what runs:

- The agent loop doesn't exist. `runloop.ts` makes exactly one `provider.respond()` call;
  tool results are never fed back to the model; there is no conversation, no streaming UI.
- The product thesis (evolving memory) is **0% deployed** — and the missing wire is one
  line: `RealProvider.respond` already accepts `context` (`real.ts:447`); the runloop just
  never passes it (`runloop.ts:79`).
- Traces — the "show your work" dataset everything intelligent depends on — are hardcoded
  to consent `unset` (`spark.ts:134`) and held in a memory-only sink that dies on reload.
- Everything is stored in 7 single-key localStorage blobs; brain and library re-serialize
  the whole store on every mutation, with a documented fail-open-to-**empty** on quota
  corruption (~5 MB cliff).
- The workspace is a 256 KB in-memory snapshot of top-level text files — "agent that edits
  files" is structurally "agent that rewrites small text files it cannot read."
- Meanwhile the *safety* layer is genuinely best-in-class: Keystore keys that never enter
  JS, SSRF-hardened native fetch, path jail, write gate with drift detection, deterministic
  DoD, untrusted delimiters, redaction discipline.

**The strategic insight from the intelligence audit:** ei's discipline (append-only logs,
provenance gates, shadow modes, sealed-corpus measurement) is normally what slows
intelligence features down. Here the hard parts are already built and gate-proven —
the gap between existing and running is mostly **one function call wide**. The efficient
path is last-mile wiring first, structural refactors second, new surfaces third.

---

## 1. Product state of record (from the docs review)

| Claim | Reality |
|---|---|
| "Genuinely evolves from use" (BLUEPRINT thesis) | Memory recorded, never injected. context.v2 off by owner order; n≥30 sealed-set gate guarantees months more protocol before anything user-visible changes. Every sealed set so far is n=10; the E3 hold-out is CONTAMINATED. |
| Think Tank (cases → probation → doctrine) | Name only. No engine, no screens; `thinkTank.enabled: true` flag lies. |
| Canopy | Specified, never built; contradicts Canopy v3's own D0 ("post-release"); 12 owner rulings pending; UNKNOWN placement. |
| Build & preview (E5), Evolution (E6), Surfaces (E8), Hardening (E9) | NOT STARTED — 40% of roadmap. |
| Progress "61%" | Dominated by scaffolding, measurement protocols, and design docs. Real-key device proof UNVERIFIED; every provider call ever made hit a local fake server. |
| Commercial model | Silently dropped (SPACEDIVER had ~$12–15/mo + Play Billing). No recorded decision. |
| Docs layer | Exceeds shipped features: ATLAS_FULL 2,561 L re-deriving other specs; duplicate PASTE_TO_CLAUDE at two levels; STANDING_RULES/HANDOFF/RESUME_PROMPT are agent-handoff protocol institutionalized as product. Status docs contradict each other (OWNER-PASS WITHDRAWN (D-043) WITHDRAWN). |

**Threshold drift flagged:** precision gate raised 0.30→0.60 mid-project; D-029 admits the
original 0.30 "came from the observed result, not derived from the metric definition."
The measurement ceremony is guarding a switch that is off by owner order anyway.

---

## 2. Findings by layer

### 2.1 Agent core

- **B1 — Provider contract can't express an agent.** `ProviderAdapter.respond({task, mode,
  context?})` (`providers/provider.ts`) is single-shot: no message array, no streaming
  callback, no tool-result continuation; `context` is never passed by any caller.
- **B2 — No tool layer.** Blueprint promised `agent/tools/` with risk+schema. Reality: one
  ad-hoc read-only tool (`library/tools.ts`, 204 L) executed *after* the response and
  dead-ended into the UI. The model never sees its own tool output.
- **B3 — Reply protocol is fragile.** Plan/writes ride on a regex over a fenced ```json
  block in prose (`real.ts parseReply`). One model that formats differently silently
  degrades ei to chat.
- **B4 — Workspace is a toy.** `Workspace` (`agent/workspace.ts`) is a sync in-memory Map,
  seeded per run with ≤256 KB of top-level text files (`spark.ts:74–115`), flushed by
  whole-file diff against a seed. No dirs, no async, no large files. Blocks file tools,
  E5 sandbox, real verification.
- **B5 — Mode system is cosmetic.** ask/debug/build are policy-identical at runtime; ask
  mode still demands plan approval for a plan that cannot write (`modes.ts`,
  `runloop.ts`), so every question costs a meaningless second tap.
- **System prompt is 6 lines** (`real.ts:152–158`); `max_tokens: 4096` hardcoded; no step
  cap; the deterministic effort tiers (T0–T3, `effort.ts`) are dead code.

### 2.2 Data & persistence

- 7 independent localStorage single-key stores; brain/library re-serialize the entire store
  per mutation (`brain/store.ts:195–200`); ~5 MB quota; documented fail-open-to-empty.
- **Run history is one slot.** `ei-session-v1` holds a single run, task text stripped,
  7-day TTL; restored sessions are display-only — approve/reject buttons render but
  silently no-op (`spark.ts:152–187`). "The record is the asset" (FOUNDER_MVP_v2) is
  currently false in ei's own code.
- **No durable trace sink.** `MemoryTraceSink` only (`traces.ts:76`); brain provenance
  (`traceIds`) points at traces that don't survive a reload. The citation co-occurrence
  data (`state.retrievedIds`) is written nowhere durable.
- **No background execution** beyond library-fetch WorkManager retry. No foreground
  service, no notifications, no sync, no backup beyond manual JSONL export.
- Hardcoded constants everywhere: 256 KB preload, 400 tool tokens, 8 KB excerpt, 2 MB
  fetch body; no store has eviction or growth caps.

### 2.3 Built-but-unwired intelligence assets (the highest-leverage finding)

Each of these is **built, tested, and device-proven** — only the last-mile wiring is missing:

| # | Asset | Missing wire | Becomes |
|---|---|---|---|
| 1 | Context v2 assembler — 7 sections, budgets, byte-identical shadow proof (0.177 ms/turn, gate-e3b) | `respond()` accepts `context`; runloop doesn't pass it | The product thesis: agent walks in knowing decisions, constraints, failure history |
| 2 | `gateFinalMessage` + claim gate + citation gate (`dod.ts:88`, `brain/gate.ts`, `library/citations.ts`) | No caller outside tests | Every final message becomes a gated artifact: UNVERIFIED flagged inline, dead citations surfaced |
| 3 | TraceRecorder — typed, redacted, consent-gated | Hardcoded `'unset'`; memory-only sink; no UI | Run inspector, evolution substrate, eval data |
| 4 | Session persistence w/ redaction + TTL | One key instead of N | Run history, diff replay, longitudinal memory data |
| 5 | BudgetGovernor — real engine, native caps | No UI at all; Spark's "raise the cap in Settings" is a dead-end instruction | Spend meter, per-run cost line |
| 6 | Catalogue — 2.3 MB models.dev snapshot, licensed, validated | Zero importers, zero UI | Capability-annotated model picker, pre-flight "this model can't call tools", cost estimates |
| 7 | Effort tiers T0–T3 (`effort.ts`) | 0 importers; `max_tokens` hardcoded | Cheap asks, bounded builds, effort chip |
| 8 | Tool results + streaming | `toolResults` never rendered; SSE parsed but reply resolved as one string | "Retrieved from your library" strip; token-by-token rendering — the single most-felt UX upgrade available |
| 9 | Machine verification | `verify()` = `files.length > 0` (`spark.ts:142–146`) | Real checks: parse/syntax, project-declared command; the DoD's credibility rests on this |
| 10 | SSRF-hardened native fetch bridge | One consumer (library) | "Read this link" in ask mode with identical untrusted-wrapping, verbatim reuse of `checkFetchUrl` |
| 11 | Device harness — CDP driver, screenshot diffs, fake provider server, ~200 gate artifacts | Run only by hand per gate | `npm run device-test` regression suite per PR; later, on-device self-verification for E6 |

### 2.4 UI & flows (from the flow trace)

- Full-shell `innerHTML` re-render per navigation (`main.ts:35–57`); no reconciliation; no
  virtualization; `spark.ts` is a 702-line god-module with 9 imports and 5 module-scope
  singletons. Every new feature fights the render model — streaming text especially.
- **Feel-level dead ends:** restored sessions show controls that silently do nothing;
  library cards have no tap handler, so a failed capture's Retry UI is unreachable except
  via citation chips; no "approve all" for multi-write plans; provider setup is ~7
  interactions when key-prefix inference could make it 2.
- Well-built flows worth not touching: share-intake (best in app), trash/restore,
  transfer conflict handling, agent-writes-flush-into-Files.

### 2.5 Security posture — the keep-list

Genuinely better than most production agents; do not regress during refactors:
Keystore AES-256-GCM keys never re-entering JS (`EiKeysPlugin.java:30–90`); https-only
enforced twice with the loopback exception gated behind `EI_DEBUG`; SSRF blocklist mirrored
TS+native with post-DNS re-check; untrusted delimiters with delimiter-escaping; deep
redaction before UI/trace/storage; field-allowlisted provider records; compile-time-gated
debug seams with release-bundle scans. **Known debt:** triple path validation
(`pathscope.ts` / `transfer.ts` / `EiWorkspacePlugin.java`) can drift — consolidate on
`pathscope` + native; MemoryWorkspace flush has no journal (crash can partially apply).

### 2.6 Docs & process debt

Delete or archive: ATLAS_FULL re-derivation, duplicate PASTE_TO_CLAUDE, RESUME_PROMPT as a
permanent layer. Fix: DEFAULT_FLAGS truthfulness (see Prune), PROGRESS-vs-REPORT
contradictions, the n≥30 injection gate (replace with ship-at-n=1 + kill switch + inspector).

---

## 3. Competitive context (from the competitor analysis)

**Where a competitor attacks:** the missing agent loop (kill shot), blind writes, memory
off, localStorage ceilings, no sync/accounts, BYOK friction, Android-only, no streaming.
**What they'd steal:** the Keystore key handling, path jail, fetchguard, write gate, DoD
concept, untrusted-delimiter discipline, theme engine.
**What they can't copy quickly:** verifiable-trust as a brand — but it only differentiates
on a competent agent. Trust on a mute agent is a museum.
**Defense = the same list minus the ceremony:** real loop → memory on at n=1 → onboarding →
persistence → prune. Plus one zero-cost item they didn't have: ei's evidence chain
("Why did ei do this?" receipt surface, idea I below) is a differentiator no other mobile
agent has, and the append-only architecture makes it trustworthy in a way post-hoc logs
aren't.

---

## 4. The unlocks

| Unlock | What | Unblocks |
|---|---|---|
| **U1 Conversation + loop primitive** | `chat(messages, tools, {onDelta, signal})` contract + iterating AgentLoop | streaming, multi-turn, tool use, memory injection, background runs — all become configuration |
| **U2 Tool registry + real file service** | `agent/tools/` (risk+schema, blueprint §3), async SAF-backed FileService replacing MemoryWorkspace | file agent, E5 sandbox, real verification, graduated autonomy |
| **U3 One persistence service** | SQLite/IndexedDB behind `core/db.ts`, replacing all 7 localStorage stores, migrations + quarantine | run history, scale, sync format, crash-safe flush |
| **U4 Reactive UI core** | store + component layer, CSS untouched, incremental per screen | streaming render, run history, diff views, cheap future screens |
| **U5 Live telemetry** | trace consent UI + durable JSONL sink (mirror brain snapshot pattern) + viewer | evolution ledger, fitness, eval harness, the receipt surface |
| **U6 Last-mile wiring** (new, from the intelligence audit) | pass `context`; call `gateFinalMessage`; render `toolResults`; stream `onDelta`; surface budget; annotate with catalogue | the product thesis + honesty contract + cost story — measured in lines, not weeks |

---

## 5. Unified roadmap

Impact/effort on 1–5. Waves are the efficient implementation order; items inside a wave
can run in parallel where dependencies allow.

### Wave 0 — Wiring week (lines, not weeks; no structural change)

| # | Item | Impact | Effort | Deps | Plan |
|---|---|---|---|---|---|
| 0.1 | **Memory injection live (conservative)** | 5 | 1 | — | In `runloop.ts` `start()`, call the assembler and pass the payload through `respond({ context })` (both ends exist). Gate behind `context.assemblerV2` + master kill switch; single-section (decisions+constraints) injection first; ship at n=1 with the Brain inspector as the safety surface. Retire the n≥30 ceremony in `BRAIN_SPEC` — keep recall/precision measurement as monitoring, not a launch gate. |
| 0.2 | **Call the final-message gate** | 4 | 1 | — | Invoke `gateFinalMessage` in `AgentRun.sync()` (`runloop.ts`); flag UNVERIFIED sentences inline in `spark.ts` `renderAssistant`; dead `[lib-…]` citations get a warning chip (chips UI already exists, `spark.ts:233`). |
| 0.3 | **Durable trace sink + consent UI** | 4 | 1 | — | Settings toggle → `flags.trace.consent`; `spark.ts:134` reads it; persist JSONL to `ei-home/traces` mirroring `brain/snapshot.ts` (hash-chained, quarantine on import); record `retrievedIds` co-occurrence. Read-only trace list can ship later. |
| 0.4 | **Ask-mode gate fix + restored-session fix + approve-all** | 4 | 1 | — | `modes.ts`: `ask.planGate = false`; `spark.ts` `restore()`: render restored runs read-only with one **re-run** button (kills the silent no-op); add "approve all remaining" to the write-gate card list. |
| 0.5 | **2-step provider setup** | 4 | 1 | — | `settings.ts` `renderAdd()`: infer kind from key prefix (`sk-ant-`→anthropic, `sk-or-`→openrouter, `AIza`→gemini, else kind select); drop name + base-URL fields from the default form (fallbacks already exist in `saveAndValidate`/`registry.ts`); provider hint CTA lands directly on the add form; announce the auto-picked model. |
| 0.6 | **Streaming render** | 5 | 2 | U4-lite | `ProviderAdapter.respond` gains `onDelta?`; `real.ts` already accumulates progressively (`parseLine`) — add the callback; `spark.ts` appends to the assistant bubble. Largest felt UX win available with no backend work. |
| 0.7 | **Prune + truth** | 3 | 1 | — | Delete `effort.ts` consumers-or-file decision is deferred to 2.3 — for now: delete legacy runtime branch (`runtime.ts`, `graph\|legacy` flag), remove `catalogue/snapshot.json` weight only after 1.5, correct `DEFAULT_FLAGS` (`thinkTank`, `canopy` → false/removed until engines exist), merge `brain/retrieve.ts` + `library/bm25.ts` into one BM25 module, delete library tiers, record the sync/monetization decision in `DECISIONS.md`. |
| 0.8 | **Flow micro-fixes** | 3 | 1 | — | Library card tap → `openLibraryItem()` (unreachable Retry fix); "select all" in selection bar; folder-chip "ask about this folder"; broad-root warning gets one-tap "create 'ei' folder here and use it" (`EiWorkspace.mkdir` already exists); last-destination default in transfer dest sheet; auto-rename option in conflict sheet. |

### Wave 1 — The structural month (the real unlocks)

| # | Item | Impact | Effort | Deps | Plan |
|---|---|---|---|---|---|
| 1.1 | **Agent loop primitive (U1)** | 5 | 4 | 0.x stable | Redefine `ProviderAdapter` → `chat({messages, tools?, signal?, onDelta?})`; port the four dialect parsers in `real.ts` (they already accumulate tool-call deltas — the salvageable part); delete `parseReply`'s prose-JSON contract, plan/writes become tool calls; rewrite `AgentRun.start()` as `while (turn.toolCalls) { execute; append tool result message; continue }` with the write gate wrapping only the file-write tool; add step cap from effort tiers. Rewrite `tests/agent.test.ts` first. |
| 1.2 | **Tool registry + file service (U2)** | 5 | 3 | 1.1 | `src/agent/tools/` with `interface Tool { name; risk; schema; run(args, ctx) }`; implement `read_file`, `list_dir`, `edit_file` (line-range patch → existing writegate diff); `pathscope.ts` becomes the single TS validator (delete the `transfer.ts` duplicate); add native list/stat/stream-read to `EiWorkspacePlugin.java`; async `FileService` replaces `MemoryWorkspace` in the app (keep it for tests); delete the 256 KB preload (`spark.ts:74–115`). |
| 1.3 | **Persistence service (U3)** | 5 | 3 | — | `@capacitor-community/sqlite` (or `idb`); `src/core/db.ts` with migrations + transactions; migrate `brain/store.ts`, `library/store.ts`, `providers/store.ts`, `session.ts`, `prefs.ts`, `config.ts` one at a time behind each store's existing storage-shim seam; run-history table + list UI; replace fail-open-to-empty with quarantine (pattern already in `snapshot.ts`); revisit `session.ts` task-stripping: redact-at-export, not delete-at-rest. |
| 1.4 | **Reactive UI core (U4, incremental)** | 4 | 4 | — | `core/store.ts` (observable store) + `core/dom.ts` (keyed render helpers); migrate `library.ts` first (virtualized list), then `spark.ts` (0.6 streaming wants it), then files/settings; CSS untouched. |
| 1.5 | **Catalogue + budget surfaces** | 3 | 1 | — | Import `catalogue.ts` into `settings.ts`: searchable presets, capability annotations ("can't call tools" pre-flight), context-window vs budget display; spend meter in Settings (`budgetGet`/`budgetSetCaps` — the comment-promised surface); per-run cost line in Spark. |

### Wave 2 — Intelligence compounding (needs Wave 0–1 data)

| # | Item | Impact | Effort | Deps | Plan |
|---|---|---|---|---|---|
| 2.1 | **Multi-turn chat UI** | 4 | 2 | 1.1, 1.3, 1.4 | Message-list screen over the loop primitive; turns persisted via U3; conversation context assembled by the (now-live) assembler. |
| 2.2 | **Agent-proposed memory (auto-capture)** | 4 | 2 | 0.3, 1.1 | Post-run: propose `constraint`/`failure` records from `plan-rejected`/`diff-rejected`/`check-fail` events, `confidence: low`, through the existing `mayPromote` gate (`brain/gate.ts:135`) which already demands trace/utterance provenance; cap proposals per run; one-tap confirm/dismiss in Spark. |
| 2.3 | **Effort tiers + workspace brief + routing** | 3 | 2 | 1.1, 1.5 | Wire `selectEffort` → `max_tokens`/step caps; effort chip in composer; deterministic workspace brief (file tree digest, last-run writes, project-type sniff) as an assembler section — replaces the file-count "verification" environment; route T0→cheap model via catalogue metadata. |
| 2.4 | **Failure recurrence radar** | 3 | 2 | 2.2 | Match new task text against failure records (`symptoms`, `rootCause`, `recurrenceCount`) at plan time; increment `recurrenceCount` automatically; measure recall/precision on a sealed corpus before shipping (E4b methodology). |
| 2.5 | **Library intelligence** | 3 | 1–2 | 0.3 | More-like-this off the existing BM25 fingerprint; cited-count badge from persisted `retrievedIds`; suggested folder on intake (last, after measuring ①). |
| 2.6 | **Real verification** | 4 | 2 | 1.2 | Replace `files.length > 0` with change-appropriate checks: syntax/parse for code edits, detected `package.json` script when present, honest "no machine check available" otherwise. DoD's credibility rests on this. |

### Wave 3 — Differentiating surfaces (after the loop is proven)

| # | Item | Impact | Effort | Deps | Plan |
|---|---|---|---|---|---|
| 3.1 | **"Why did ei do this?" receipt surface** | 5 | 3 | 0.3, 1.3 | Tap any applied write or brain record → walk the trace chain backwards (plan step → citation → approval timestamp). Append-only architecture makes it trustworthy. E8's "Time Travel" is exactly this. No other mobile agent has it. |
| 3.2 | **Graduated autonomy + background runs** | 4 | 4 | 1.1, 1.2, 1.3 | Foreground service + notification (WorkManager already present); trust ladder: N approvals of a tool from a path prefix → batch-approve suggestion with undo (never a bypass — propose-never-apply invariant holds unattended); strict-mode toggle; routine scheduled runs last of all. |
| 3.3 | **"Read this link" + web-context answers** | 3 | 1 | 1.2 | Reuse the SSRF-hardened fetch bridge + `checkFetchUrl` verbatim; untrusted-wrapped like `library_search`. |
| 3.4 | **Device-test regression suite** | 3 | 2 | — | `scripts/device-eval.mjs` + `device-drive.mjs` + `fake-provider.mjs` → `npm run device-test` per PR: golden screenshots + store assertions per flow. |
| 3.5 | **E5 build & preview sandbox** | 4 | 5 | 1.2, 1.3 | esbuild-wasm in a worker over the real FileService; CSP-locked iframe preview; repair loop through the agent primitive (1.1). |

### Build first: 0.1, 0.6, then 1.1

- **0.1 (memory on)** — the product thesis is one `context` parameter away, both ends are
  built and gate-proven, and it's the only item that turns the *stated* differentiator on.
- **0.6 (streaming)** — the largest felt improvement available, no structural change;
  users judge the app by this every single run.
- **1.1 (agent loop)** — the root unlock. Hardest part (dialect parsing, retries, budget,
  cancellation) is already built and tested in `real.ts`; the loop converts the most
  existing code into the most capability. Pair with 1.2 (tools) — a loop without tools
  changes nothing user-visible, and they share one test rewrite.

Run 0.3/0.4/0.5 in parallel as the "trust & friction" track — each is ~a day, and
together they fix the three worst user-visible lies (dead traces, dead controls, 7-step
setup).

---

## 6. What NOT to build (explicit kills)

- **Canopy** — its own protocol's D0 says post-release; Brain already provides the
  machinery. Strike from the roadmap or move to post-launch research.
- **Think Tank / evolution engine (E6) before 2.2 ships** — the promotion ladder is
  meaningless until runs produce memory records to promote.
- **Library tiers** — label ceremony, no surface. Delete.
- **Atlas re-derivation & duplicate handoff docs** — archive.
- **The n≥30 injection gate as a launch blocker** — replace with ship + kill switch +
  inspector + monitoring.
- **New safety implementations** — every new file-touching feature must reuse
  `pathscope` + native SAF validation + writegate, never add a fourth copy.

## 7. Invariants to hold through every item

1. Keys never re-enter JS; https-only double enforcement; `EI_DEBUG`-gated loopback.
2. Untrusted delimiters on every tool/fetch result; delimiter-escaping preserved.
3. Redaction before storage/display/trace; `trainable: false` unchanged.
4. Write gate: no path applies a write without a recorded approval; DoD cannot go falsely
   green (and 0.2/2.6 make that mean something).
5. Every evolving subsystem keeps a kill switch; defaults tell the truth.
6. Tests written before the refactor (the repo's own DoD rule); no test narrowed or skipped.
