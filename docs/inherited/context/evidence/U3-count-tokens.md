# U3 resolution — Anthropic `POST /v1/messages/count_tokens` billing

**Status: CONFIRMED — FREE to call (not billed).**

Source (official Anthropic docs), accessed 2026-11-19:
- Token counting guide: https://platform.claude.com/docs/en/build-with-claude/token-counting
- API reference: https://platform.claude.com/docs/en/api/messages/count_tokens
- Pricing: https://platform.claude.com/docs/en/about-claude/pricing

## Evidence (verbatim from the official token-counting page, "Pricing and rate limits")

> "Token counting is **free to use** but subject to requests per minute rate limits based on your
> usage tier. ... Token counting and message creation have separate and independent rate limits.
> Usage of one does not count against the limits of the other."

Also (from the same page, Note): "The token count is an **estimate**. ... Token counts might include
tokens added automatically by Anthropic for system optimizations. **You are not billed for
system-added tokens**. Billing reflects only your content."

And (FAQ): "Does token counting use prompt caching? No, token counting provides an estimate without
using caching logic."

## Implication for R-CTX-6

- **Source (2) — official free token-count endpoint — is AVAILABLE for Anthropic** (`count_tokens`,
  free). This is valid ground truth for calibrating the estimator on the Anthropic provider.
- Source (1) — recorded real provider responses with usage fields — remains ABSENT (P0 E015).
- **No provider call is made in P1.** Calling `count_tokens` still requires a real API key and is a
  network call to the provider, so per run control ("any provider call needs my explicit approval
  and a hard cap in code before the call") it is deferred: the calibration harness is wired in
  `token-budget.js`, but the actual calibration run is owner-approved + hard-capped (see
  PROPOSED-PLAN). R-CTX-6 stays UNVERIFIED until that approved run executes.

## Anthropic Haiku 5.5 facts captured for the config table (pricing page, 2026-11-19)

- Base input (prompts ≤100k tok): $0.10 / MTok; output $0.50 / MTok.
- 5m cache write 1.25× ($0.125 / MTok); 1h cache write 2× ($0.20 / MTok); cache hit 0.1× ($0.01 / MTok).
- Tool-use system prompt overhead (added by the provider when ≥1 tool is present):
  Haiku 5.5 = **286 tokens** (tool_choice auto/none) / **406 tokens** (any/tool). This is provider-side
  and sits at the front of the cache prefix; it is NOT counted in the app's own 312-token estimate but
  does count toward the 512-token minimum cacheable prefix on the wire.