# Provider facts (P0 audit) — verified from official docs, accessed 2026-11-19

Source of truth for the provider-adapter contract (P1). Anything not confirmable from
an official doc page is marked **UNVERIFIED** and must be confirmed before coding.
No field is filled from memory.

## Anthropic (real provider: `claude-haiku-5-5`; `docs/MASTER.md:49`)

| Field | Value | Source | Verified |
|---|---|---|---|
| Window size | **UNVERIFIED** (not on the caching/count pages fetched) | https://platform.claude.com/docs/en/about-claude/models/overview (not fetched in P0) | 2026-11-19 |
| Cache mechanism | Explicit opt-in via `cache_control` (up to 4 breakpoints) OR automatic (single top-level `cache_control`); cache prefix order = `tools` → `system` → `messages` | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | 2026-11-19 |
| Cache lifetime | Default 5 min (refreshed free on each hit); optional 1 h TTL at higher write price | same | 2026-11-19 |
| Min cacheable prefix | 512 tokens for `claude-haiku-5-5` (model-dependent: 1024–4096 for others) | same | 2026-11-19 |
| Tool-call format | `tools` array (`name`/`description`/`input_schema`); `tool_use`/`tool_result` blocks; `tool_choice` auto/any/tool/none | https://platform.claude.com/docs/en/api/messages/count_tokens | 2026-11-19 |
| Token-counting method | Official endpoint `POST /v1/messages/count_tokens` (counts tools/images/docs without creating a message). Page does not state a charge → "free" **UNVERIFIED** (treat as free; confirm before relying) | https://platform.claude.com/docs/en/api/messages/count_tokens | 2026-11-19 |
| Cache usage fields | `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens` (input_tokens = tokens after last breakpoint) | prompt-caching page | 2026-11-19 |
| Cache read/write price (Haiku 5.5, ≤100k prompts) | read 0.1× ($0.01/MTok); 5 m write 1.25× ($0.125/MTok); base input $0.10/MTok | prompt-caching pricing table | 2026-11-19 |

## OpenAI (BYOK; `docs/tools/cost_policy.json` allows only cheap patterns: haiku/flash-lite/flash/mini/small)

| Field | Value | Source | Verified |
|---|---|---|---|
| Window size | **UNVERIFIED** (not fetched) | https://platform.openai.com/docs/models (not fetched) | 2026-11-19 |
| Cache mechanism | Automatic, on by default, no code changes, no extra fee; prefix routing by hash of initial tokens (~256), optional `prompt_cache_key` | https://developers.openai.com/api/docs/guides/prompt-caching/ ; https://developers.openai.com/cookbook/examples/prompt_caching101 | 2026-11-19 |
| Cache lifetime | Typically cleared after 5–10 min inactivity, always within 1 h of last use (classic). GPT-5.6+: 30 min default (12 h on Responses API) | https://openai.com/index/api-prompt-caching ; cookbook prompt_caching_201 | 2026-11-19 |
| Min cacheable prefix | 1024 tokens, in 128-token increments (GPT-4o/newer) | prompt-caching guide | 2026-11-19 |
| Tool-call format | `tools` = `[{type:"function", function:{name,description,parameters}}]`; `tool_choice` | app adapter `matey-api-router.js:1018-1019` (code) + docs | 2026-11-19 |
| Token-counting method | Client-side tokenizer (tiktoken/o200k); **no official hosted count endpoint** (UNVERIFIED = none found) | — | 2026-11-19 |
| Cache usage fields | `usage.prompt_tokens_details.cached_tokens` | prompt-caching guide | 2026-11-19 |
| Cache discount | Model-dependent (gpt-4o 50%; gpt-4.1 75%; GPT-5.x 90%). GPT-5.6+: writes 1.25×, reads 0.1× | cookbook; pricing (not fully fetched) | 2026-11-19 |

## Gemini (BYOK)

| Field | Value | Source | Verified |
|---|---|---|---|
| Window size | **UNVERIFIED** (not fetched) | https://ai.google.dev/gemini-api/docs/models (not fetched) | 2026-11-19 |
| Cache mechanism | Implicit (automatic, default Gemini 2.5+) AND explicit (manual `caches.create` on generateContent API; not on Interactions API / Gemini 4 Argon+) | https://ai.google.dev/gemini-api/docs/caching | 2026-11-19 |
| Cache lifetime | Explicit default TTL 60 min (updatable; min 1 min, no max); implicit cached prefix up to 24 h | https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/context-cache/context-cache-overview | 2026-11-19 |
| Min cacheable prefix | Gemini 2.5 Flash/Pro = 2048; Gemini 3.x/4.x = 4096 (some 3.x flash preview 6144) | https://ai.google.dev/gemini-api/docs/caching | 2026-11-19 |
| Tool-call format | `tools`/`functionDeclarations` (also OpenAI-compat layer) | https://ai.google.dev/gemini-api/docs/caching | 2026-11-19 |
| Token-counting method | Official `models.{model}:countTokens` endpoint (Gemini API); token guide | https://ai.google.dev/gemini-api/docs/tokens (referenced; not fetched) | 2026-11-19 |
| Cache usage fields | `usage_metadata.cachedContentTokenCount` / `usage.total_cached_tokens` | Gemini caching docs | 2026-11-19 |
| Cache discount | Explicit: 90% on Gemini 2.5+, 75% on 2.0; implicit passes savings automatically | context-cache overview | 2026-11-19 |

## R-CTX-6 source assessment (calibration ground truth)

- **Source (1) recorded real provider responses with usage fields: ABSENT.** No JSON fixture of
  real responses exists (`E015`). The only `usage` seen in tests is a mock injected via
  `__SD_FAKE_ROUTE` returning `{prompt_tokens, completion_tokens}` (`docs/phase8/token_count_test.py`,
  `docs/phase1/verify_phase1.py`) — not recorded provider output.
- **Source (2) official free token-count endpoint:** Anthropic `POST /v1/messages/count_tokens`
  EXISTS (free status UNVERIFIED); Gemini `:countTokens` EXISTS; OpenAI none. None is called by the
  app today (`E015`: only a local wasm `count_tokens` for the debugger kernel).
- **Conclusion:** R-CTX-6 is **UNVERIFIED for every provider in P0**. The estimator
  (`MateyTokenizerCount` = gpt-tokenizer o200k_base, `matey-tokenizer.js`, with `chars/4` fallback
  in `matey-context.js:18` / `matey-agent-telemetry.js:129`) is not calibrated against any provider
  ground truth. A minimal, capped calibration run is proposed in `PROPOSED-PLAN.md` for approval.