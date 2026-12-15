# Provider system spec (V5a) — look-independent

Implements REQUIREMENTS #4/#8 and rulings D-042 (catalogue hint layer,
local/LAN conditions). No visual decisions here.

## Catalogue schema

Bundled snapshot (`src/catalogue/snapshot.json`, dated, MIT — see
LICENSE-models.dev.txt): providers[] {id, name, api, env[], npm, doc,
models[] {id, name, tool_call, reasoning, attachment, context, output,
cost_in, cost_out, modalities}}. Loader validates shape and fails loudly on
malformation. Snapshot is a *hint layer*: it seeds presets, never proves
online behaviour at runtime.

Two independent axes (never conflated):
- **Verification tier** per preset: `fixture` (proven vs real captured
  response), `docs` (snapshot metadata only), `unverified`.
- **Capability source** per capability value: `api` (live response this
  session), `registry` (snapshot), `user` (owner-edited), `unknown`.
  Unknown renders as unknown — never coerced to false (silent failure ban).

## Adapters

| Adapter | Style | Streaming | Tools | Auth attach (native) |
|---|---|---|---|---|
| openai-chat | POST /chat/completions (chat) | SSE `data:` chunks, `stream_options.include_usage` | function tools | Authorization Bearer |
| openai-responses | POST /responses | SSE typed events (output_text.delta, function_call_arguments.delta, response.completed) | function tools | Authorization Bearer |
| anthropic-messages | POST /v1/messages | SSE typed events (content_block_delta, message_delta usage) | tool_use blocks | x-api-key + anthropic-version header |
| gemini | POST /v1beta/models/{m}:streamGenerateContent?alt=sse | SSE candidate parts | functionCall parts | x-goog-api-key (never ?key=) |
| generic (custom) | OpenAI-compatible chat (default) or Anthropic-compatible (user-selected type) | SSE as above | as selected | per selected type |

All sends go through EiKeys native transport (`httpRequest` buffered,
`httpStream` SSE + `httpStreamCancel`); keys never enter JS. Retries: only
pre-content network/timeout/tls failures and 429, bounded backoff; never
retry after partial content (honest mid-stream failure surfaces instead).
Errors classified to calm states (bad-key / refused / rate-limited /
malformed / network / budget) — raw vendor text never becomes UI copy.

## Add-provider flows

1. **Pick a preset**: searchable gallery (monochrome marks); preset fills
   name/type/base URL/auth style from catalogue; tier badge shown.
2. **Custom OpenAI-compatible / Anthropic-compatible**: guided form —
   name → type → base URL (live preview of the exact request path that will
   be called; trailing `#` pins the path verbatim) → key (native store,
   masked) → Fetch models (fallback: manual entry) → probe → capability
   marks (from API when reported, else registry hints, else unknown) →
   enable. New providers start disabled until probe passes or owner
   overrides with explicit "use anyway" (labelled unverified).
3. **Paste a base URL, auto-detect**: recognise known hosts
   (api.openai.com, api.anthropic.com, generativelanguage.googleapis.com,
   openrouter.ai, api.groq.com, api.deepseek.com, api.mistral.ai,
   generativelanguage…, dashscope…, bigmodel.cn…) and preselect the preset;
   uncertain hosts fall back to probing `/models` then `/v1/models` shapes
   and report what was actually learned ("model list shape: OpenAI-style").
4. **Import/export provider configs WITHOUT keys**: JSON {name, type,
   baseUrl, models, defaults, budgets}; keys excluded by construction
   (export strips keyRef→key mapping; import always requires re-entering
   keys). Schema-versioned; unknown fields dropped on read (mirrors the
   provider-record sanitiser).
5. **Multi-key**: named keys per provider (label, last4, validated state),
   enable/disable each; one active key per provider at a time (picker);
   round-robin only as explicit opt-in; dead key shows its own honest state.
6. **Per-provider budget**: day/task token caps (native counters, D-042);
   shown with spend-to-date; cap is a hard stop, calmly worded.
7. **Fallback routing**: ordered fallback list per mode; enabling shows
   exactly which providers may receive the task (cross-boundary local→cloud
   fallback requires separate consent per D-042 cleartext rule).
8. **Per-mode default model**: Ask / Plan / Build (+ Evolve later) each pin
   provider+model; composer reflects the effective choice; Auto-routing is
   an labelled opt-in showing the currently chosen model after each run.
9. **Local servers**: only via the V6 cleartext mechanism (private-range
   literal IPs, labelled "not encrypted, home network only", revocable,
   never for cloud keys).

## Validation rules (per provider, fixture-backed)

- OpenAI: GET /v1/models 401 → bad-key (fixture + device, LIVE).
- Anthropic: GET /v1/models 401 → bad-key (LIVE).
- Gemini: GET /v1beta/models; 400 with API_KEY_INVALID marker → bad-key;
  bare 400 → refused (fixture + device, LIVE).
- OpenRouter: GET /auth/key (200 proves key; 401 unauth/bogus → bad-key;
  no saved key → refused). Public /models NEVER validates (R1, LIVE).
- All others: zero-cost probe endpoint per style family (models list for
  OpenAI-compat; /v1/models Anthropic-compat; Gemini models list), captured
  as a real fixture before the preset tier may rise above `docs`.
  Providers with no zero-cost probe (e.g. Perplexity chat-only): tier stays
  `docs`/`unverified` with "cannot verify without a paid call" marking.
- Truncated (>2MB) bodies classify `malformed` with the too-large message;
  never partial-parse (D0 C2 lesson).

## Unsupported capabilities

Capability matrix per model built from (api → registry → user) sources with
the source shown in UI details. Unsupported tool-calling/vision/files are
marked in the model picker *before* send; attempting them produces a calm
pre-send refusal, never a silent dropped attachment or failed send.
