# LAYER [3] map — what feeds the project-docs slot today

Phase P1. Read-only mapping; token counts are ESTIMATED (o200k_base via `matey-tokenizer.js`),
logged in `docs/context/evidence/E021.txt` (ledger E021).

## CONTRADICTED (recorded, audit continues)

P0 `AUDIT.md` already recorded that **no PROJECT.md / brief / rules file is injected** (E013). This
P1 step set out to "read the brief/rules files identified in AUDIT.md", but those files do not exist
at the named paths:

| Claimed path (from an early subagent note) | Exists? |
|---|---|
| `app/public/AGENTS.override.md` | **ABSENT** |
| `docs/DISCLOSURE.md` | **ABSENT** |
| `docs/los-vega-mb1/MATEY-BRIEF.md` | **ABSENT** |
| `docs/canopy/c2/06-orchestration-prompt.md` | **ABSENT** |

The only `AGENTS.md` in the repo is `mobile/AGENTS.md` — an **Expo/React Native** guidance file for a
separate `mobile/` subproject (2,586 chars, **614 tokens**, E021). Space Diver is a Capacitor WebView
app, so this file is **not** the agent's brief and is **not injected**.

## What actually feeds [3] today

**Nothing. The [3] (PROJECT.md) slot is empty.**

- `_projectDocs` is set to `null` and project_docs auto-generation is disabled:
  `app/public/matey-agent.js:3520` (`this._projectDocs = null`) and `:3522`
  (`Auto task-folder/project_docs generation disabled: files land at workspace root.`). The
  `project_docs` write path still exists (`:3724-3726`) but is never populated automatically.
- The agent's *rules/guidance* content is **inline in [1]**, not a separate [3] file. The base system
  string is a template literal at `app/public/matey-agent.js:3626`:
  `"You are Space Diver's coding agent. Use tools to read/write files. When modifying existing code,
  STRICTLY use this exact inline diff block format: <<<<<<< SEARCH ... >>>>>>> REPLACE"`.
  Tier directive, TODO protocol, reasoning budget, mode rule, style profile, security rule and the
  long-term-memory block are all appended to this same [1] system message (`:3627-3662`).

So today the seven-layer assembly is really: **[1] system (inline), [2] tools, [3] = ∅,** then
history/retrieval/task below the prefix. There is no brief/rules file to "map" into [3]; [3] is a
greenfield slot.

## Token counts (ESTIMATED, E021)

| Item | Tokens | Notes |
|---|---|---|
| Base system string [1] | 53 | exact template literal extracted from source |
| Representative full system [1] | 256 | base + T2 + TODO + HIGH + BUILD + security + sample memory |
| `mobile/AGENTS.md` (Expo, NOT injected) | 614 | unrelated subproject |
| Representative `PROJECT.md` [3] | 68 | conventions + commands + architecture + constraints |

## What a PROJECT.md would contain vs. what exists

A `PROJECT.md` (the [3] slot) should hold **durable, project-wide conventions**: build/test/lint
commands, architecture orientation, coding conventions, hard constraints, and pointers. None of that
exists as a file today; the equivalent guidance is either inline in the [1] base string (agent
identity, diff format, tier/TODO/mode) or implicit in per-task prompts. `mobile/AGENTS.md` is the
closest *file*, but it targets the wrong platform and is not injected.

## Cache-floor answer

- PROJECT.md is empty (no unique content; its [1] system text was duplicated and removed per R3), so **[3] = 0 tokens** and the slot is omitted (empty string, no header). Shadow diff confirms projectMd = 0.
- Actual assembled stable prefix per mode, counted with `matey-tokenizer.js` (countTokens, ESTIMATED o200k_base), system + tools + [3], minus one minimal user message (`countTokens` of bare user message = 1):
  - Ask:   system 67 + tools 1 + [3] 0 = prefix 68  → gap to 512 floor = 444
  - Debug: system 67 + tools 77 + [3] 0 = prefix 144 → gap to 512 floor = 368
  - Build: system 67 + tools 77 + [3] 0 = prefix 144 → gap to 512 floor = 368
- These are ESTIMATED and **unverified on the wire**: no provider `count_tokens` call was made (Part 2 blocked — ANTHROPIC_API_KEY absent), so whether the on-wire prefix reaches the 512-token floor on any provider is unknown. Anthropic's provider-side tool-use system prompt (~286 tokens on Haiku 5.5 when ≥1 tool is present) is not in these app-side estimates and may push the on-wire prefix over 512 in practice; that requires a live call before relying on it.

**P0 finding downgrade (process):** the P0 finding "cache does not activate on any provider" is
downgraded to **UNVERIFIED**. Reason: the ~286-token tool-use overhead Anthropic adds to the cache
prefix is not accounted for in the app-side estimates above, so whether the on-wire prefix reaches the
512-token floor on any provider cannot be determined without a live `count_tokens` call. No provider
call was made; the finding remains UNVERIFIED.

**Conclusion for P1 design:** `NeutralMessage.layers.projectMd` models a currently-empty slot; P1 does
not populate it. The cache-floor gap is surfaced explicitly by `TokenBudget.cacheReport()` and by the
`AdapterContract` `minCacheableTokens`/`cacheFloorGapTokens` fields, so P2 can decide whether to add a
small PROJECT.md to cross the floor. No token-saving claim is made for the empty [3] slot.
