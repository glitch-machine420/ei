# Provider ecosystem research (U0 T3) — 2026-12-15

Legend: **LIVE** = behaviour verified on ei today (device/fixtures, D0-010/R1)
or in the models.dev snapshot fetched 2026-12-15. **DOCS?** = from general
knowledge, must be re-verified against official docs before presets ship.

## a. Provider table (>= 25)

| Provider | API style | Auth | Base URL (snapshot) | Model list | Zero-cost validation | Key page | Quirks | Verified |
|---|---|---|---|---|---|---|---|---|
| OpenAI | OpenAI chat + Responses | Bearer | https://api.openai.com/v1 | GET /models | GET /models (401 bad-key) | platform.openai.com/api-keys | Responses API differs from chat; org/project keys | LIVE |
| Anthropic | Anthropic messages | x-api-key + anthropic-version | https://api.anthropic.com | GET /v1/models | GET /v1/models (401) | console.anthropic.com | version header mandatory | LIVE |
| Google (Gemini) | Gemini | x-goog-api-key (or ?key=) | https://generativelanguage.googleapis.com | GET /v1beta/models | GET /v1beta/models; 400+API_KEY_INVALID marker = bad-key, bare 400 = refused | aistudio.google.com | 400 overloaded meanings | LIVE |
| OpenRouter | OpenAI-compatible | Bearer | https://openrouter.ai/api/v1 | GET /models (PUBLIC 200 any key!) | **GET /auth/key** (401 unauth/bogus) | openrouter.ai/keys | /models must never validate (R1) | LIVE |
| xAI (SpaceXSI) | OpenAI-compatible | Bearer | https://api.x.ai/v1 | GET /models | GET /models | console.x.ai | snapshot name "SpaceXSI" | snapshot; probe DOCS? |
| Mistral | OpenAI-compatible (+ native) | Bearer | https://api.mistral.ai/v1 | GET /models | GET /models | console.mistral.ai | agent/connector extras | snapshot; probe DOCS? |
| DeepSeek | OpenAI-compatible | Bearer | https://api.deepseek.com | GET /models | GET /models | platform.deepseek.com | balance endpoint exists | snapshot api; probe DOCS? |
| Groq | OpenAI-compatible | Bearer | https://api.groq.com/openai/v1 | GET /models | GET /models | console.groq.com | fast LPU; rate limits tight | snapshot; probe DOCS? |
| Together AI | OpenAI-compatible | Bearer | https://api.together.xyz/v1 | GET /models | GET /models | api.together.ai | serverless + dedicated | snapshot; probe DOCS? |
| Fireworks AI | OpenAI-compatible | Bearer | https://api.fireworks.ai/inference/v1 | GET /models | GET /models | fireworks.ai | deployment-scoped models | DOCS? |
| Perplexity | OpenAI-ish chat only | Bearer | https://api.perplexity.ai | none known | tiny chat only (not zero-cost) → mark probe-unsupported | perplexity.ai/settings/api | search-grounded; no list endpoint | DOCS? |
| Cohere | Native v2 (+ compat) | Bearer | https://api.cohere.com/v2 | GET /models | GET /models | dashboard.cohere.com | embeddings/rerank strengths | snapshot; probe DOCS? |
| Cerebras | OpenAI-compatible | Bearer | https://api.cerebras.ai/v1 | GET /models | GET /models | cloud.cerebras.ai | very fast inference | snapshot; probe DOCS? |
| Ollama (local) | Native /api + OAI-compat | none (local) | http://localhost:11434 | GET /api/tags | GET /api/tags | — | local/LAN only (T3d) | DOCS? |
| LM Studio (local) | OpenAI-compatible | optional Bearer | http://localhost:1234/v1 | GET /models | GET /models | — | local only (T3d) | DOCS? |
| Hugging Face Router | OpenAI-compatible | Bearer (HF_TOKEN) | https://router.huggingface.co/v1 | GET /models | GET /models | huggingface.co/settings/tokens | huge catalogue | snapshot; probe DOCS? |
| Voyage AI | Embeddings native | Bearer | https://api.voyageai.com/v1 | none (embedding-only) | capability-marked, no chat probe | dashboard.voyageai.com | embeddings only — never offer chat | DOCS? |
| Azure OpenAI | OpenAI (deployment-scoped) | api-key header | https://{resource}.openai.azure.com | deployment-dependent | deployment models GET w/ api-version | portal.azure.com | resource+deployment in URL; guided flow must ask | snapshot; probe DOCS? |
| Alibaba DashScope | OpenAI-compatible mode | Bearer (DASHSCOPE_API_KEY) | https://dashscope-intl.aliyuncs.com/compatible-mode/v1 | GET /models | GET /models | modelstudio.console (intl) | workspace-scoped endpoints exist | snapshot; probe DOCS? |
| Zhipu AI | OpenAI-compatible | Bearer (ZHIPU_API_KEY) | https://open.bigmodel.cn/api/paas/v4 | GET /models | GET /models | open.bigmodel.cn | CN endpoint; intl variant exists | snapshot; probe DOCS? |
| Moonshot (Kimi) | OpenAI-compatible | Bearer | https://api.moonshot.ai/v1 | GET /models | GET /models | platform.moonshot.ai | long-context positioning | snapshot; probe DOCS? |
| MiniMax | Anthropic-compatible + native | Bearer | https://api.minimax.io/anthropic/v1 | GET /models | GET /models | platform.minimax.io | dual API styles | snapshot; probe DOCS? |
| SiliconFlow | OpenAI-compatible | Bearer | https://api.siliconflow.com/v1 | GET /models | GET /models | cloud.siliconflow.com | CN-friendly aggregator | snapshot; probe DOCS? |
| SambaNova | OpenAI-compatible | Bearer | https://api.sambanova.ai/v1 | GET /models | GET /models | cloud.sambanova.ai | fast inference | snapshot; probe DOCS? |
| NVIDIA NIM | OpenAI-compatible | Bearer | https://integrate.api.nvidia.com/v1 | GET /models | GET /models | build.nvidia.com | invoke-key flows | snapshot; probe DOCS? |
| Cloudflare Workers AI | OpenAI-compatible (account-scoped) | Bearer + account id | https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai/v1 | account models | GET /models (account in path) | dash.cloudflare.com | two-part credential | snapshot; probe DOCS? |
| Venice AI | OpenAI-compatible | Bearer | https://api.venice.ai/api/v1 | GET /models | GET /models | venice.ai | privacy positioning; 131 models snapshot | snapshot; probe DOCS? |
| Xiaomi MiMo | OpenAI-compatible | Bearer | https://api.xiaomimimo.com/v1 | GET /models | GET /models | platform.xiaomimimo.com | new entrant | snapshot; probe DOCS? |
| Hyperbolic | OpenAI-compatible | Bearer | https://api.hyperbolic.xyz/v1 | GET /models | GET /models | app.hyperbolic.xyz | GPU cloud | DOCS? |
| Replicate | Native (predictions) + OAI-compat beta | Bearer | https://api.replicate.com/v1 | GET /models | GET /models? (verify) | replicate.com/account/api-tokens | prediction-style calls differ | DOCS? |

ei today ships presets for only OpenAI/Anthropic/Gemini/OpenRouter/custom
(registry.ts). Everything above is the preset backlog; each preset needs a
verified zero-cost probe (or an honest "cannot verify key without a paid
call" mark, e.g. Perplexity) before it can show ✓.

## b. models.dev evaluation (fetched live 2026-12-15)

- What: open database of providers/models (330 providers in the live
  snapshot). `GET https://models.dev/api.json` returns one object keyed by
  provider id; verified fields — provider: `id, name, api, env[], npm, doc,
  models{}`; model: `id, name, family, attachment, reasoning, tool_call,
  temperature, cost{input,output,cache...}, limit{context,output},
  modalities, open_weights, release_date, last_updated, description?`.
  Sample verified: `openai` entry env `["OPENAI_API_KEY"]`, npm
  `@ai-sdk/openai`, 41 models; `openrouter` 368 models.
- Licence: **MIT** (`LICENSE` in repo root, verified via GitHub API contents
  + raw file 2026-12-15). Code/data bundling permissible WITH attribution;
  provider *logos* are third-party trademarks — MIT does not license brands.
  Ship monochrome generic marks drawn/tinted by ei tokens (REQUIREMENTS #5),
  or text monograms; do not bundle vendor logo files without separate basis.
- Freshness: snapshot is generated continuously upstream (repo has sync
  tooling); a bundled snapshot ages — ship with `snapshot_date` shown in UI
  ("provider catalogue from models.dev, <date>") and optional consented
  refresh (BYOK-style toggle, default off per req #8) fetching api.json
  (public, no key) and re-validating shape before replacing.
- Feasibility: bundle a *subset* (id/name/api/env/npm + per-model
  id/cost/limit/capability flags), compressed JSON ≈ a few hundred KB;
  derive presets (base URL, auth var name → header style, capabilities) from
  it; probes still configured per style family (OpenAI-compat majority share
  one prober). Unknown/unsupported fields must degrade to "capability
  unknown" marks, never silent assumptions (req #4).

## c. Add-provider flows in BYOK clients (adopt)

- Cherry Studio: preset list (60+) → name/API-format/base URL/key form;
  API format selectable (OpenAI / Anthropic / Gemini / Responses endpoints);
  "Fetch model list" or manual entry; Check button; `#` suffix pins fixed
  path; new providers start disabled; per-key management (multiple keys,
  labels, enable/disable, round-robin on desktop).
- Chatbox: presets + custom (name, API mode = OpenAI-compatible or
  Gemini-compatible, key, host, optional path defaulting to
  /v1/chat/completions); per-model capability checkboxes (unset = text-only);
  Check → "connection successful".
- Adopt for ei: (1) searchable preset gallery with monochrome marks;
  (2) guided custom: name → type (OpenAI-compat / Anthropic-compat /
  Gemini / Responses / local) → base URL (with live path preview + `#`
  escape) → key → fetch models (fallback manual) → probe (zero-cost
  endpoint per style; OpenRouter uses /auth/key pattern) → capability marks
  derived + editable → enable. (3) Local-server discovery hints (well-known
  ports 11434 Ollama, 1234 LM Studio) behind the T3d cleartext decision.
  (4) Paste-a-base-URL auto-detect: recognise known hosts (api.openai.com,
  api.anthropic.com, generativelanguage.googleapis.com, openrouter.ai,
  api.groq.com, api.deepseek.com...) and preselect the matching preset.
  (5) Import/export provider profiles as JSON without keys (keys never
  export; req #8) — UNVERIFIED whether leaders do this well; design ours.
- Avoid: silent "unconfigured = plain text" capability defaults (mark
  unknown explicitly); URL-key auth styles (ei forbids; header only).

## d. Local/LAN vs no-cleartext release rule

Current ei rule: release builds refuse cleartext (native plugin + JS guards;
loopback allowed only in twin/debug builds over adb reverse).

Options (trade-offs, no decision taken here):
1. **Keep blocked; LAN via HTTPS only** (user serves local model behind TLS,
   e.g. reverse proxy / tailscale cert). Safest; worst onboarding.
2. **Labelled per-provider exception**: user explicitly enables
   "allow local network (cleartext) for this provider", with a persistent
   visible warning chip on that provider and in chat ("local · unencrypted").
   Release build keeps global no-cleartext; exception is narrow, audited,
   revocable. Matches req #4 (local servers) + #6 (honest marking) +
   #8 (consent). **Recommended for owner decision.**
3. **Loopback-only exception** (127.0.0.1/localhost to companion apps on the
   same phone): smaller surface than LAN; still cleartext.
Whichever: never weaken the global rule silently; no IP-literal LAN presets
without the exception flow; document in settings data-safety copy.

## e. Multi-key, budgets, routing, per-mode defaults (ideas)

- **Multiple keys per provider** (Cherry pattern): named keys, enable/disable,
  last-used rotation or pinned-per-project; each validated independently;
  dead key → honest "key X rejected" state, never silent fallback.
- **Per-provider + per-project budgets**: soft warn at N% (calm, req #5),
  hard native cap at budget (T4 budget governor) counting tokens/cost from
  provider usage fields where available, else estimates labelled as such.
- **Fallback routing**: ordered fallbacks per mode (Chat/Plan/Build) with
  explicit "calls may fall back to <provider>" disclosure before enable;
  never fall back across trust boundaries (local→cloud) without consent.
- **Per-mode default models**: one default model per mode (Ask/Plan/Build/
  Evolve) + per-preset "cheap/fast" and "frontier" quick picks; Auto-routing
  (Replit pattern) only as labelled opt-in with visible current choice.
- **Cost display**: models.dev cost fields → "≈ $x / 1k tok" hints in picker,
  marked "provider list price, may differ".
