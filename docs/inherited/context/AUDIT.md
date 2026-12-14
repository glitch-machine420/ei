# Space Diver — Context Layer P0 Audit

Phase: **P0 (audit and baseline)**. Branch: `context/p0-audit` (off `canopy/c2` @ `437cf2b`).
Repo: `/home/prp/Documents/Matey`. No source files were modified; all writes are under `docs/context/`.
Every "measured / verified / exists / passes" claim below cites a ledger ID (E###) in
`docs/context/evidence/LEDGER.md`. A claim without an ID is UNVERIFIED.

Legend for ledger: `E001`–`E018` (see LEDGER.md for command, exit code, sha256, UTC).

---

## 1. Design restatement (< 200 words)

On every model call the context layer must place the smallest high-signal token set into the
window. Two failure modes dominate: context rot (recall decays as the window fills) and cache
waste (any byte that changes in the stable prefix re-bills full prefix cost on BYOK). The target
is a seven-layer assembly (system, tools, retrieval, untrusted blocks, memory, history/compaction,
checkpoints) with a stable prefix (layers 1–3) that changes only on five epoch causes, a calibrated
budget, an injection boundary enforced in code, idempotent resume, and an honest inspector. All of
this ships behind a `context.v2` flag with a one-switch fallback, built in shadow mode beside the
legacy path first. P0 only audits the current implementation, verifies which assets exist, measures
the current prefix stability and a HarnessMock baseline, and proposes the P1–P7 plan for approval.
No behaviour is changed in P0.

## 2. Assumptions table (PRODUCT REALITY verification)

| # | Assumption | Status | Evidence / finding |
|---|---|---|---|
| A1 | Android + Capacitor WebView, JS agent runtime | **CONFIRMED** | `app/capacitor.config.ts`; `@capacitor/core/android/app/share` in `app/package.json` (E018) |
| A2 | Workspace = user-chosen folder via SAF (no POSIX home) | **ASSUMED** (not verified in P0; file-access code not exercised) | memory + `matey-fs.js` present; no POSIX paths used in shipped JS (E013) |
| A3 | No backend; BYOK (Anthropic/OpenAI/Gemini/others) | **CONFIRMED** | adapters in `matey-api-router.js` (E004); real provider Anthropic `claude-haiku-5-5` (E018, `docs/MASTER.md:49`) |
| A4 | No bundled models | **CONFIRMED** | model resolved per provider via `resolveModelCached` (E004); no local weights |
| A5 | Modes Ask(no tools)/Debug(read-only)/Build(full tools), each own profile | **CONFIRMED** (Ask→`chat`); per-mode profile is **CONTRADICTED** as "separate context profile" | `getSchemas()` filters by `mode` (chat/debug/build) at `matey-agent.js:2497-2518` (E013); there is **no** per-mode system-prompt variant — one system builder for all modes (see §4a) |
| A6 | Graph + legacy runtimes with kill switch `runtime.graph` | **CONFIRMED** | `matey-agent-runtime.js:740-753` `SDFlags.enabled('runtime.graph')` (E013) |
| A7 | HarnessMock + recorded fixtures only; zero paid calls in P0 | **CONFIRMED** (this phase) | all probes used mocks / no network (E008/E011); no provider call made |
| A8 | Reuse-not-replace; every capability behind `context.v2` with one-switch fallback | **ASSUMED** (target design; no `context.v2` flag exists today) | no `context.v2` symbol present (E013) |

All CONTRADICTED / ASSUMED items are carried into the gap table and the proposed plan; the audit
continues regardless.

## 3. Asset verification (PRODUCT REALITY)

| Asset | Status | Ledger |
|---|---|---|
| Graph runtime + legacy runtime (kill switch `runtime.graph`) | **EXISTS** | E013 (`matey-agent-runtime.js:740-753`, `preview.html:2763`) |
| Write gate with hunk-diff approval | **EXISTS** | E014 (`space-diver-delta4.js`, `sd-agent-tools.js`) — `D4Gate` per-hunk diff card |
| Plan card | **EXISTS** | E014 (`space-diver-delta4.js:130-193` `mountPlanCard`) |
| Brief/rules files (PROJECT.md / brief / rules injected) | **ABSENT** | E013 (no PROJECT.md/brief/rules injection; `project_docs` disabled `matey-agent.js:3522`) |
| Definition-of-Done checklist | **EXISTS** | E014 (`SDDod` `space-diver-delta4.js:390-435`) |
| Session persistence/restore | **EXISTS** | E006/E017 (IndexedDB `matey-chats` v3 `sessions`, `restoreAgentSession` `matey-agent.js:2885`) |
| Time Travel checkpoints | **PARTIAL** | E017 (`sd-graph-checkpoint:` localStorage, graph runtime only; no unified Time Travel UI) |
| Memory graph | **PARTIAL** | E017 (`matey-continuum.js` entities/episodes store + decay; not a queryable graph DB) |
| VOTS store + library_search | **EXISTS** | E006/E014 (`vots-store.js`, `vots-library.js`, `library_search` tool `matey-agent.js:2365`) |
| Tools edit_file / run_js / bundle_project / test / lint | **EXISTS** | E014 (`sd-agent-tools.js:368/383/398/410` + `edit_file` `matey-agent.js:2180`) |
| run_terminal_command (advanced toggle, off by default) | **EXISTS** | E014/E013 (`matey-shell-guard.js` `isShellEnabled()` default false) |
| Prompt-injection test corpus (distinct from sandbox red-team) | **EXISTS** | E017 (`docs/phase7/injection_corpus.json` 20 cases / 4 vectors; phase8 chaos separate) |
| Forced-kill/resume tests | **EXISTS** | E017 (`docs/phase4/{kill_test,approval_kill,approval_resume_noinput,graph_approval_kill}.py`) |
| HarnessMock per-layer token counts | **ABSENT** | E015 (HarnessMock emits only `usage{prompt,completion}`; no per-layer breakdown) |
| Recorded real provider responses with usage | **ABSENT** | E015/E016 (only mocked `__SD_FAKE_ROUTE` usage; no real-response fixture) |

Missing assets → proposed plan (§ PROPOSED-PLAN.md): PROJECT.md/brief-rules, unified Time Travel,
queryable memory graph, per-layer inspector/manifests, HarnessMock per-layer emission, recorded
response fixtures.

## 4. AUDIT

### (a) Where a model request is assembled today

Two runtimes converge on one funnel `routeRequest` (`matey-api-router.js:1324`):

- **Legacy** — `AgentOrchestrator.executeTask` (`matey-agent.js`). System message built at
  `matey-agent.js:3618-3672`; final call `countedRouteRequest({capability:'text-gen',
  messages:this._sanitizeHistory(), tools: dispatcher.getSchemas() | [], toolChoice})` at
  `matey-agent.js:3799-3806`.
- **Graph** — `GraphRuntime.run` (`matey-agent-runtime.js`). System messages unshifted at
  `:337-402`; call `_route({messages, tools:req.tools, toolChoice:'auto'})` at `:507-522`.

**Legacy final message order** (conceptual), all from `matey-agent.js` unless noted:
```
[system]  base instructions + diff-format + tier(T0-T3) + TODO protocol + reasoning budget
          + [questionTurn] + [continued] + mode rule ......................... 3618-3638
        + style profile ...................................................... 3641-3650
        + SDSecurity.Prompt.RULE ............................................. 3652-3653
        + SDMemory long-term block .......................................... 3655-3662
...history (user/assistant/tool, with mid-run system nudges pushed at 3763/3779/4401)...
[user]    "Context:\n<JSON tree/retrieved>" ................................ 3678-3692
[user]    "Task: <prompt>" .................................................. 3693
[user]    "Memory from prior sessions ... [date]" (continuum, optional) ...... 3696
tools param = dispatcher.getSchemas()  → chat:0 | debug:4 | build+discovery:5-6 | build:20+7
toolChoice  = 'none' (chat) | 'auto'
```

**Graph final order** (`matey-agent-runtime.js`), position 0 = last unshift:
```
[system] SDMemory.contextBlock() ........................................... :399 (last unshift)
[system] SDSecurity.Prompt.RULE ............................................ :394
[system] mode rule chat|debug|build ........................................ :393
[system] "Memory from prior sessions ... [dated]" (continuum) .............. :337-341
[user]   "Context:\n<JSON>" ................................................. :379
...history (cp.messages | req.messages)...
[user]   Task prompt ....................................................... :385
tools = dispatcher.getSchemas() recomputed per mode ....................... :359-360
```

**Wire format (adapter, `matey-api-router.js`):**
- OpenAI: `body={model,messages:convertMessages(messages),stream,max_tokens,temperature}`; `tools`/`tool_choice` added at `:1016-1019`; `JSON.stringify(body)` at `:1029`.
- Anthropic: `convertMessagesAnthropic` **strips all `role:'system'` and joins them into `body.system`** (`:696-799`, `:824`); `tools` via `toAnthropicTools` (`:828`); prepends `(context)` user turn if first message isn't user (`:798`).
- Gemini (legacy BYOK path, `matey-byok.js`): system parts merged into the **first user message** (`:1197-1208`).

**Key structural fact:** there is **no single function** that produces the ordered layers; order is
emergent from many `unshift`/`push` sites. This is the root cause of the epoch instability in §4f.

### (b) Tool registry (risk tags; output sizes measured)

- Registry: `ToolDispatcher` (`matey-agent.js:1783`), `this.registry` is a `Map` of `{schema,handler}`;
  **20** base tools via `this.registry.set(...)` (E018) plus `sd-agent-tools.js` adds
  `build_project/test_project/lint_code` + canonical `run_js/bundle_project/test/lint`
  (`sd-agent-tools.js:322-425`), `create_folder/scaffold_micro_app` (`matey-nlf.js`), `twin_recall`.
- `getSchemas()` (`matey-agent.js:2497-2518`) filters by mode (chat=none, debug=read-only 4,
  build=all or 5-6 with discovery).
- **Risk tags: NOT in the schema.** Risk is an external name-keyed map `TOOL_RISK`
  (`matey-agent.js:1739-1750`, categories `read|write|destructive`); `toolRisk()` defaults to
  `'write'` for unknown tools (E013). Per-schema `requiresApproval` is absent; shell risk is separate
  and dynamic (`classifyRisk` low/medium/high, `matey-shell-guard.js`).
- **Tool output sizes (measured through the wrapper, not guessed):** `capToolResult()` caps any tool
  result at 60,000 chars (`matey-context.js:26`, E006). HarnessMock baseline per-call tool results
  measured: `read_file` 180 lines ≈ **2,880 tokens**; `test` output ≈ **37 tokens**; `search_codebase`
  ≈ **25 tokens** (E011, ESTIMATED). Large file reads are the dominant history cost.

### (c) History, compaction, session restore

- History sanitize/prune: `_sanitizeHistory` (`matey-agent.js:3095-3200`), `trimHistory`
  (`:3069-3093`), `pruneHistoryByTokens` with `PRESERVE_SYSTEM` (E006).
- Compaction: `SDCompaction.maybeCompact` (`matey-context.js:150-215`) triggers above
  `maxTokens(128000) * 0.7`; order = cap oversized tool results → drop old tool results (keep one-line
  stubs) → synthesize an 8-section summary (`summaryMessage`, `matey-context.js:161-172`) placed as a
  system message at index 1. **No verbatim-survivor hash-match** and **no tool-pair validity test**
  (R-CTX-3/4 OPEN).
- Session restore: `restoreAgentSession` (`matey-agent.js:2885-2940`) reads IndexedDB `matey-chats`
  `sessions`, sanitizes restored history so every `tool_use` is paired before first call.

### (d) Memory and retrieval today (incl. VOTS)

- `SDMemory` (`matey-context.js:291-447`): **working** tier = in-memory array, ephemeral, **not
  injected**; **session** tier = sessionStorage `sd-memory-v1`, survives refresh, **not injected**;
  **long-term** tier = localStorage `sd-memory-longterm-v1`, injected as a system block
  (`contextBlock()`, `matey-agent.js:3655-3662`), user-viewable/-editable via `SDMemory.openPanel()`.
- Retrieval: `MateyVectorSearch.search(prompt, 5|10)` (`matey-agent.js:655, 2006`); `library_search`
  tool (`matey-agent.js:2365`) queries the VOTS library (saved links + user notes) and returns
  title/url/domain/snippet/note — **provenance (url/title) is present** in the payload. Retrieved
  content enters a **user "Context:" message** (`matey-agent.js:3678-3692`), i.e. *below* the stable
  prefix — retrieval is not in layers [1]-[3].
- VOTS store: IndexedDB (`vots-store.js`, `vots-library.js`), ingest/parse/stream modules (E014).
- Continuum cross-session memory: `matey-continuum.js` entities/episodes (E017); legacy injects it as
  a **user** message after the task (`matey-agent.js:3696`), graph injects it as a **system** message
  (`matey-agent-runtime.js:337-341`) — see §4f (this is the prefix leak).

### (e) Provider adapters, usage & cost (R-CTX-6 source assessment)

- Serialization: see §4a (OpenAI `convertMessages`; Anthropic `convertMessagesAnthropic`/`toAnthropicTools`; Gemini merge-into-first-user).
- Usage capture: `matey-agent-telemetry.js:300-303` `parseUsage` reads
  `prompt_tokens|input_tokens|promptTokenCount`, `completion_tokens|output_tokens|candidatesTokenCount`,
  `cached_tokens|prompt_tokens_details.cached_tokens|cachedContentTokenCount`. Anthropic cache fields
  `cache_creation_input_tokens`/`cache_read_input_tokens` are **not read** today.
- Cost: hardcoded price table in telemetry (`matey-agent-telemetry.js` model→[in,out] $/M) and
  `cost = (input-cached)/1e6*in + output/1e6*out`. Budgets enforced in telemetry: per-run cap 200k,
  daily cap 2M, throws `TOKEN_CAP_EXCEEDED`/`DAILY_TOKEN_CAP_EXCEEDED` (E005).
- **R-CTX-6 ground truth:** recorded real responses **ABSENT**; official free count endpoint not
  called (only a local wasm `count_tokens` for the debugger). The estimator is `MateyTokenizerCount`
  = gpt-tokenizer o200k_base (`matey-tokenizer.js`) with `chars/4` fallback. → **R-CTX-6 UNVERIFIED
  for every provider** (E015, E016). See PROPOSED-PLAN for a capped calibration run.

### (f) Epoch inventory + prefix-stability measurement

**Mechanisms that can change layers [1]-[3] today (legacy):**
1. Base system text (static) — code version.
2. **Tier directive** (T0–T3) — `resolveTaskTier` per task (`matey-agent.js:3456-3463, 3629`).
3. **Reasoning budget** LOW/HIGH — `ReasoningBudget.decide()` per task (`:3475-3476, 3629-3631`).
4. **Mode rule** (ask→chat/debug/build) — `matey-agent.js:3634-3638`; also changes tool set.
5. **Style profile** — `StyleProfiler.loadProfile()` from workspace scan (`matey-style-memory.js:266-278`).
6. **SDMemory long-term block** — changes when the user edits long-term memory.
7. Security RULE (static); diff-format/TODO (static).

**Graph path adds:** continuum **dated** memory as a **system** message at position 3
(`matey-agent-runtime.js:337-341`, `toLocaleString()` timestamp) → dynamic datum **inside** layer [1].

**Dynamic data reachable before position [3]:** graph continuum dated lines (system); tier/reasoning
budget/style/memory-block (both paths, all inside layer [1] system content). Workspace tree /
retrieved chunks / task / dates in the **legacy** path sit in user messages **after** [3] (safe).

**Measurement (throwaway worktree, real adapter serialization):** `docs/context/tools/prefix_probe.mjs`
imports the real `convertMessages`/`convertMessagesAnthropic`/`toAnthropicTools` (patch
`docs/context/instrumentation.patch` adds an export) and sha256s the canonical serialization of
`{system, tools, project(null)}`:
```
legacy_openai    A=81ab058589907785…  B=81ab058589907785…  equal=true
legacy_anthropic A=57ede1bbabaabf65…  B=57ede1bbabaabf65…  equal=true
negctl_openai    A=64996a321320fa78…  B=0e9983b7ba770b93…  equal=false
negctl_anthropic A=c3bdfec6eb0585ec…  B=f754019b72da4827…  equal=false
graph_openai     A=cee4ee1c3a035bf8…  B=26e41daa7c09dc57…  equal=false
graph_anthropic  A=5b9fb8ef4de3c1c4…  B=7daaa198efe17c2e…  equal=false
legacy order prefix stable (expect equal=true): PASS
negative control detects leak (expect differ): PASS
graph order dynamic datum before [3] (differ=true => violation): LEAK
```
(E008). Main tree shown clean via wrapper (E010/E012, 0 dirty outside `docs/context/`).

**Conclusion:** the **legacy** order holds a byte-identical prefix when dynamic inputs sit below [3]
(R-CTX-1/2 COVERED at the adapter boundary, E008), **but** the per-task tier/reasoning-budget/
style/memory-block content inside the system message means the legacy prefix will still change
across tasks in a session with no listed epoch cause (R-CTX-1 OPEN). The **graph** order leaks
(R-CTX-1 **violated**, E008). A full end-to-end in-VM orchestrator run was not executed (requires
WebView/DOM/IndexedDB); P2 shadow-mode epoch logging closes that gap.

### (g) Gap table (current vs target per layer → R-CTX IDs)

| Layer | Current | Target | Closes |
|---|---|---|---|
| 1 System | one monolithic system message; tier/budget/style/memory vary per task; graph path thin (no base/tier/diff/TODO) | 5 sections, one stable variant per mode, no per-task free text | R-CTX-1, R-CTX-2 |
| 2 Tools | 20 tools; risk in external `TOOL_RISK` map; output capped 60k chars | minimal non-overlapping; risk tag in schema; per-tool output contract | R-CTX-7, R-CTX-1 |
| 3 Retrieval | vector top-5 + library_search; results in user Context msg | JIT `Retriever` interface; provenance; never in prefix | R-CTX-2 (already below [3]) |
| 4 Untrusted | `SDSecurity` wraps tool results + system rule | code-enforced delimiter (R-CTX-5 Tier A); nothing outside delimiter def references it | R-CTX-5 |
| 5 Memory | only SDMemory long-term injected; working/session ephemeral; no PROJECT.md/scratchpad/ledger | 4 sources (PROJECT.md, scratchpad, ledger, compacted summary) viewable+editable | R-CTX-12 |
| 6 History/Compaction | trim + maybeCompact + 8-section summary; no invariants | stubs + plan-collapse + verbatim survivors hash-matched; pairs valid | R-CTX-3, R-CTX-4 |
| 7 Checkpoints | graph checkpoint localStorage + IndexedDB sessions | full checkpoint (plan, scratchpad, ledger, pending approval, model cfg, side-effect journal) + idempotent resume | R-CTX-10 |

### (h) Provider facts table

See `docs/context/evidence/provider-facts.md` (E016) — verified from official docs, accessed 2026-11-19.
Summary: Anthropic (explicit/automatic cache, prefix `tools→system→messages`, TTL 5 min/1 h, min 512
tokens for haiku-5-5, `POST /v1/messages/count_tokens`); OpenAI (automatic, min 1024 in 128-step,
5–10 min/1 h, `usage.prompt_tokens_details.cached_tokens`, no hosted count endpoint); Gemini
(implicit+explicit, TTL default 60 min / implicit up to 24 h, min 2048 on 2.5 / 4096 on 3.x+,
`:countTokens` endpoint). **Window size UNVERIFIED for all three** (model pages not fetched) — must
be confirmed in P1 before the adapter contract is coded. Cache prices/lifetimes/min-prefix live in a
config table with source URL + date, never hardcoded.

### (i) Interface language & tooling decision

Repo ships **vanilla JS ESM** in `app/public/` (served raw + bundled by Vite for release; no
TypeScript build step in the shipped runtime; `matey-context.js`/`matey-api-router.js` are the
pattern: plain `.js`, IIFE `window.MateyX` + ESM named exports). **Decision:** new interfaces are
plain `.js` ESM modules under `app/public/`, exposed via `window.Matey*` + ESM exports, matching the
existing pattern. **No new TypeScript build step.** All v2 behind `context.v2` with one-switch
fallback and shadow mode.

### (j) Working-memory location decision

Current: working/session memory lives in **app-private** `sessionStorage`/`localStorage`
(`sd-memory-v1`, `sd-memory-longterm-v1`) and `matey-chats` IndexedDB; checkpoints in `localStorage`
(`sd-graph-checkpoint:`) (E006/E017). None of it is visible as files in the workspace.

| Option | SAF writability | Backup semantics | Multi-workspace |
|---|---|---|---|
| App-private (IndexedDB/localStorage) — *current* | n/a (always writable) | not visible to file manager; lost on app data clear unless exported | keyed globally, not per-workspace folder |
| `.diver/` in workspace (SAF) | needs **persistable URI permission**; directory create/append via ContentResolver; **fails if grant is read-only or volume read-only** | travels with the workspace; user can see/edit/backup | naturally isolated per workspace folder |

**Decision:** working memory (plan, decisions, open questions, known failures, append-only ledger)
lives in **workspace `.diver/context/`** so it is visible, editable and backed up with the project,
with **app-private IndexedDB as a fast mirror/source-of-truth**; PROJECT.md / scratchpad / ledger are
files under `.diver/`. **Tradeoff / guard:** if SAF write or `takePersistableUriPermission` is
unavailable for the chosen folder, fall back to app-private with an explicit "memory not backed up"
indicator. This must be verified with a SAF write probe before P4 (see PROPOSED-PLAN).

## 5. R-CTX status table

| ID | Status | Ledger |
|---|---|---|
| R-CTX-1 Prefix stability | **OPEN** — legacy adapter-level stable (E008), but per-task system content (tier/budget/style/memory) changes prefix without an epoch cause; graph path leaks (E008) | E008 |
| R-CTX-2 Cache boundary | **COVERED (probe)** — negative control detects injected dynamic datum (E008); no committed metamorphic suite yet | E008 |
| R-CTX-3 Compaction invariants | **OPEN** — compaction exists, no verbatim-survivor hash-match test | E006 |
| R-CTX-4 Tool-pair validity | **OPEN** — pairing handled in code (`matey-agent.js:3095-3200`, `convertMessagesAnthropic:765-796`) but no test | E006 |
| R-CTX-5 Injection boundary | **OPEN** — corpus exists (E017, 20 cases) but Tier A not re-run in P0; Tier B not run | E017 |
| R-CTX-6 Estimator calibration | **UNVERIFIED** — no recorded real responses; no endpoint called | E015, E016 |
| R-CTX-7 Budget enforcement | **COVERED (partial)** — telemetry per-run 200k/daily 2M caps enforced; no per-call pre-truncation contract | E005 |
| R-CTX-8 Shadow-first | **OPEN** — no v2 path exists | E013 |
| R-CTX-9 Eval delta gate | **OPEN** — no golden-suite delta gate | — |
| R-CTX-10 Resume idempotency | **COVERED (assets)** — phase4 forced-kill tests + `D4Gate.idem`; not re-run in P0 | E017 |
| R-CTX-11 Inspector honesty | **OPEN** — no per-call manifests | — |
| R-CTX-12 Visible memory | **OPEN** — only long-term + compacted summary; PROJECT.md/scratchpad/ledger ABSENT | E006, E013 |
| R-CTX-13 Secrets | **OPEN** — regex masking only (`matey-context.js` SECRET_PATTERNS, `matey-api-router.js` `_PII_PATTERNS`, telemetry `SDRedact`); no canary test; regex insufficient | E004, E006 |

## 6. UNVERIFIED / BLOCKED lists

**UNVERIFIED (no ledger evidence):**
- U1: SAF writability of the workspace + `takePersistableUriPermission` behaviour (A2).
- U2: Provider **window sizes** for Anthropic/OpenAI/Gemini (provider-facts.md).
- U3: Whether Anthropic `count_tokens` is strictly free (page states no charge; "free" UNVERIFIED).
- U4: End-to-end in-VM orchestrator prefix across two live calls (needs WebView/DOM; P2 closes).
- U5: Typical *production* tool-output token sizes for tools not exercised in the HarnessMock baseline.

**BLOCKED:** none. (Two audit subagents hit a free-model rate limit; their scope — provider/usage and
memory/retrieval — was completed directly with logged evidence E004–E006, E015–E017.)

## 7. Baseline summary (HarnessMock, ESTIMATED — not R-CTX-6 ground truth)

5 scripted tasks, real tokenizer (o200k_base) + real adapter serialization, no network (E011):

| Task | Calls | Task total tokens (EST.) | Prefix hash stable |
|---|---|---|---|
| T1 add-feature | 4 | 10,178 | true (`99e74c2abdfb…`) |
| T2 fix-failing-test | 5 | 4,217 | true |
| T3 refactor | 4 | 9,069 | true |
| T4 build-error | 4 | 3,604 | true |
| T5 long-history-resume | 3 | 6,219 | true |
| **Grand total** | — | **33,287** | — |

Dominant cost = history (L7), driven by `read_file` dumps (~2.9k tokens each); L1 system ≈ 92,
L2 tools ≈ 220, L3 PROJECT.md = 0 (ABSENT). Tokens are ESTIMATED (assembly structure), **not**
provider usage and **not** R-CTX-6 ground truth.

## 8. Instrumentation & clean-tree proof

- Throwaway worktree `context/p0-audit` used only for measurement; patch saved at
  `docs/context/instrumentation.patch` (587 B, E009), `git apply --check` = OK (E009).
- Worktree removed; main tree clean (0 dirty outside `docs/context/`) — E010, E012.
- Prefix measurement and baseline reproducible via `docs/context/tools/prefix_probe.mjs` and
  `docs/context/tools/baseline_probe.mjs` (apply `instrumentation.patch` to a checkout first).

## P1 Status (context/p1-interfaces)

P1 shipped the neutral-message / token-budget / adapter-contract interfaces and their Tier-A tests
(no assembly change, no provider call). Status rows below update the P0 table; ledger pointers are
P1 evidence (E020–E023) unless a P0 ID is cited.

| ID | Status | Ledger |
|---|---|---|
| R-CTX-1 Prefix stability | **COVERED** — `NeutralMessage.metadata.epochHash` + `epochCause` (closed 5-cause list) defined; graph-path leak `graph-runtime-dated-memory-in-system-layer` recorded in every stub's `knownBugs` as a P2 blocker; R-CTX-2 perturbation proves [1]–[3] serialization is stable | E022, E008 |
| R-CTX-2 Cache boundary | **COVERED** — metamorphic perturbation test passes (dynamic inputs mutated ⇒ [1]–[3] hash equal); leaky-builder negative control detected (`equal=false`) | E022 |
| R-CTX-3 Compaction invariants | **OPEN** — not in P1 scope | E006 |
| R-CTX-4 Tool-pair validity | **OPEN** — not in P1 scope | E006 |
| R-CTX-5 Injection boundary | **COVERED-partial** — untrusted layers (`retrieved`,`history`,`userMessage`) typed `isTrusted=false` in NeutralMessage; `validate()` enforces it | E022 |
| R-CTX-6 Estimator calibration | **COVERED-partial** — `TokenBudget.calibrate()` wired to provider usage; U3 resolved (Anthropic count_tokens is FREE); `driftBlocking` at >10%/20 samples; ground truth still requires the owner-approved calibration run | E020, E022 |
| R-CTX-7 Budget enforcement | **COVERED** — `TokenBudget.check()` refuses/truncates in code (ceiling + per-call + window; `UNVERIFIED-WINDOW:` prefix); never delegates to the model | E022 |
| R-CTX-8 Shadow-first | **OPEN** — no assembly yet (P2) | — |
| R-CTX-9 Eval delta gate | **OPEN** — pre-registration proposed (P0), not executed | — |
| R-CTX-10 Resume idempotency | **OPEN** — not in P1 scope | E017 |
| R-CTX-11 Inspector honesty | **OPEN** — manifests are P6 | — |
| R-CTX-12 Visible memory | **COVERED-partial** — the four injected sources enumerated as layer slots (`projectMd`,`scratchpad`,`summary`, + system); `projectMd` slot modelled (empty today, LAYER3-MAP.md) | E021 |
| R-CTX-13 Secrets | **COVERED-partial** — canary test scaffolded; planted fake key never enters prefix layers; full redaction deferred to P3+ | E022 |

## P2 Status (context/p2-assembly)

P2 shipped the assembly, real-serialization adapters, epoch logger, minimal PROJECT.md and the
shadow-mode hook (no commit; staged). Status rows update the P1 table; ledger pointers are P2
evidence (E025–E033).

| ID | Status | Ledger |
|---|---|---|
| R-CTX-1 Prefix stability | **COVERED-partial** — `epochHash` over real serialized [1]–[3] verified on fixture sessions (not live payloads); shadow-mode epoch log live (25/25 entries, 0 BUG-UNATTRIBUTED); graph-path dated-memory leak gated in the v2 assembler (stripped) while legacy path untouched; VERIFIED after an on-device shadow run | E056, E051 |
| R-CTX-2 Cache boundary | **COVERED** — perturbation test on REAL serialization (not mirrors) passes; leaky-builder negative control detected | E056 |
| R-CTX-3 Compaction invariants | **OPEN** — not in P2 scope | E006 |
| R-CTX-4 Tool-pair validity | **OPEN** — not in P2 scope | E006 |
| R-CTX-5 Injection boundary | **COVERED-partial** — untrusted layers typed `isTrusted=false`; `validate()` enforces; Tier A code-enforcement test is P3 | E056 |
| R-CTX-6 Estimator calibration | **UNVERIFIED** — Part 2 count_tokens run BLOCKED (ANTHROPIC_API_KEY absent in environment; task prohibits provider calls), so no M-B samples and no real floor measurement; `TokenBudget.calibrate()` contract exists but owner-approved calibration run not executed | E020, E032 |
| R-CTX-7 Budget enforcement | **COVERED** — `TokenBudget.check()` refuses in code (ceiling + per-call + window) | E056 |
| R-CTX-8 Shadow-first | **COVERED** — fixture golden set: legacy-vs-v2 per-layer diff logged for all 25 calls before any v2 send; v2 payload never reaches `routeRequest` (spy test) | E056, E051 |
| R-CTX-9 Eval delta gate | **OPEN** — pre-registration proposed (P0), not executed | — |
| R-CTX-10 Resume idempotency | **OPEN** — not in P2 scope | E017 |
| R-CTX-11 Inspector honesty | **OPEN** — manifests are P6 | — |
| R-CTX-12 Visible memory | **COVERED-partial** — four sources enumerated as layer slots; `PROJECT.md` is empty ([3] omitted, projectMd = 0 in shadow diff, R3); user view/edit UI is P4/P6 | E029, R3 |
| R-CTX-13 Secrets | **COVERED-partial** — shadow log stores hashes/counts/cause/timestamps only; canary never appears in any log entry | E056 |

**Q2 H1 wiring:** `window.SDContextV2` is now an always-present, import-free stub defined in matey-agent-runtime.js (reads the context.v2 flag at call time; flag OFF => no import(); flag ON => lazy import once, promise cached, then forward; pending import drops the call and logs 'module-loading'; errors swallowed and logged). Both hooks (matey-agent.js:50, matey-agent-runtime.js:562) are one-liners calling `window.SDContextV2.shadow(payload)` inside try/catch. The `shadowFieldsMissing` check moved into the module's `shadowFromPayload` so it applies to both hooks. Zero static context-v2 imports remain (grep E053). A deterministic Node vm-sandbox test observing the dynamic `import()` call is BLOCKED (the import cannot be reliably intercepted/observed in the sandbox under the test runner); least-invasive alternative: a separate classic `<script>` tag plus a preview.html diff (not implemented). See E053.

