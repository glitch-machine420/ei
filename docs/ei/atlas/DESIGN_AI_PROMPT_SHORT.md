# Design brief (short) — ei

**First: ask me questions about anything unclear. Do not guess.**

## Product
ei is a private Android AI agent on the owner's phone only — no account,
server, ads, or telemetry. Bring-your-own-key: the owner's provider key
sits in Android Keystore (app shows only last 4 chars, never the key).
ei answers questions; plans small tasks and proposes file changes as
diffs the owner approves/rejects one by one (nothing auto-applies;
"done" needs machine evidence); keeps a private Library of pages saved
from any app (fetched on-device, cited back as `[lib-0001]`); works in
one owner-chosen folder with trash-not-delete; and records confirmed
decisions/failures in a viewable memory ("Brain"), consent-gated. The
"evolving intelligence" engine (self-improvement proposals the owner
approves) is planned, not built — say so honestly, like the current
"Build is coming next" tab. Companion atlas (ATLAS_FULL.md) documents
every screen/state/message with REAL/PARTIAL/MOCK/PLANNED tags — never
present planned work as existing.

## Owner requirements (verbatim, non-negotiable)
1. Quality: top-notch UI/UX from the start; zero corrections target via
   research-first, approved mockups, every state designed, mechanical checks.
2. Completeness: nothing a leading AI app offers that fits ei may be missing.
3. Extensibility: new features slot in without redesign (feature registry).
4. Providers galore: presets for all major providers (xAI, Mistral,
   DeepSeek, Groq, Together, Fireworks, Perplexity, Cohere, Cerebras,
   OpenRouter…) plus guided custom OpenAI/Anthropic-compatible and local;
   unsupported capabilities marked, never silent.
5. No harsh/clashing shade anywhere (incl. errors/accents/disabled);
   one harmonised palette; monochrome logos; calm, specific, recoverable
   error copy — never alarming.
6. Truthfulness: UI never shows anything not real; limits plain and kind.
7. Accessibility: AA contrast (verify all pairs), 48dp targets,
   one-handed primaries, TalkBack labels, reduced motion, system back.
8. Privacy/BYOK: keys native, no backend, no telemetry without consent.

## Deliverables (in order)
1. Your questions. 2. Design system: harmonised semantic palettes for 5
themes, type, spacing, radius (14px controls; pills only for circular
icons/dots/chips), components in ALL states. 3. Every screen with all
states (first-run/empty/loading/populated/each error/offline/denied/
busy/success), portrait first. 4. Clickable main journeys incl.
sheets/confirms/undo. 5. PLANNED surfaces (catalogue picker, budget UI,
activity feed+undo+risk tiers, skeptic-reviewer dissent, overnight
evolution review, Build & preview, voice) designed in-system but
labelled future.

## Never change
Per-write approval with diffs; plan approval; escape-path blocking;
two-step destructive confirms (backdrop-proof; Escape cancels); keys
never shown/exported; consent-off defaults; budget refusal pre-send;
"unknown ≠ false"; honest empties over fake function. Android WebView,
system fonts, offline-capable, single ≤720px column, landscape = same.
