# Design brief — paste this to an external design AI

> Before designing anything, read the whole atlas (`ATLAS_FULL.md` in this
> folder) and then **ask me questions about anything unclear**. Do not
> guess at missing behaviour — the atlas marks unknowns `UNKNOWN`;
> collect them into your question list first.

## The product (one paragraph)

ei is a private Android AI agent that runs entirely on the owner's phone
with no ei account, server, ads, or telemetry. The owner brings their own
AI-provider key (stored in Android Keystore; the app only ever shows the
last four characters), picks one folder ei may work in, and can then:
answer questions (Ask mode); plan small tasks and approve/reject proposed
file changes one diff at a time (Build/Debug modes, with a machine-checked
"definition of done" — nothing is called done without evidence); save web
pages from any app into a private Library (fetched natively on-device,
honest failure states, cited back into answers as `[lib-0001]` chips);
browse/move/trash files in the chosen folder; and review/delete the
decisions-and-failures memory ("Brain") that ei records only with consent.
The long-term idea, "evolving intelligence", is that types of improvement
(memory, behaviour rules, self-tuning) are proposed, proven on evidence,
and only ever applied with the owner's approval — but that engine is
**not built yet** and the UI must say so honestly, exactly as the current
Build tab does. Look-independent specs live in `docs/ei/design/specs/`;
every current screen, state, message, and safety behaviour is documented
in this atlas with REAL / PARTIAL / MOCK / PLANNED / CANDIDATE tags —
**never present a PLANNED or CANDIDATE item as if it exists**; design
PLANNED screens in the same system, clearly sectioned as future.

## Owner's requirements (verbatim — non-negotiable)

> 1. Quality: top-notch UI and UX from the start; the target is zero corrections after build, achieved by research first, mockups approved before building, every state designed, and quality enforced mechanically.
> 2. Completeness: the app must not lack anything a leading AI app offers that fits ei's purpose. Every existing, planned and future feature is reachable and well presented.
> 3. Extensibility: any new feature slots in without redesign, through a feature manifest/registry and a feature template that requires all states.
> 4. Providers: not only a few. Ship presets for all major providers (xAI Grok, Mistral, DeepSeek, Groq, Together, Fireworks, Perplexity, Cohere, Cerebras, OpenRouter and more) and let the user add ANY other provider (custom OpenAI-compatible, custom Anthropic-compatible, local servers) through a guided flow. Unsupported capabilities are marked clearly, never failing silently.
> 5. Colour and tone: no unpleasant, harsh or clashing shade anywhere, including error, warning, success, disabled and accent colours. Every semantic colour derives from one harmonised palette (no raw default red). Provider logos are monochrome and tinted by tokens. Error messages are calm, specific and recoverable, never alarming.
> 6. Truthfulness: the UI never shows anything that is not real. Honest limits are shown plainly and kindly.
> 7. Accessibility and ergonomics: AA contrast (verify all token pairs), 48dp touch targets, one-handed reach for primary actions, TalkBack labels, reduced-motion support, system back handling.
> 8. Privacy and BYOK: keys stay native, no backend, no telemetry without consent.

(The provider list is illustrative — the full intended catalogue is in `06_FEATURES.md`.)

## Deliverables I want, in this order

1. **Questions first** — everything unclear or UNKNOWN in the atlas,
   grouped by screen/journey, before any mockup.
2. **Design system first**: one harmonised palette per theme (5 themes:
   nightshift, alabaster, obsidian, coastal, midnight) with semantic
   colours (error/warning/success/disabled/accent) *derived* from each
   theme's accent family — no raw default red/green; you must prove AA
   contrast for every text pair. Then type scale (sans UI / serif display
   / mono), spacing, radius (14px controls; pill only for sanctioned
   circular icons, dots, badges, chips, segmented tracks, progress),
   control heights 40/48/56, and **every component in every state**
   (default/pressed/focus/disabled/loading/error/empty) per
   `03_COMPONENTS.md` + `docs/design/CONTROLS.md`.
3. **Every screen with all its states** — use the screen files in
   `02_SCREENS/` as the checklist (first-run, empty, loading, populated,
   each error with cause+recovery, offline, permission-denied, busy,
   success). Portrait phone first; landscape must work as the same layout.
4. **A clickable flow of the main journeys** (J1–J15 in `01_JOURNEYS.md`,
   prioritising ATLAS_SUMMARY's ten), including sheets/confirms/undo.
5. **PLANNED surfaces** designed in the same system but visually sectioned
   as future work: provider catalogue picker, budget-cap usage/settings,
   activity feed with undo + risk tiers, crew/skeptic dissent on plan and
   write cards, overnight-evolution review queue, Build & preview,
   voice input/output. For each, state what behaviour you assumed and
   flag it for owner confirmation.

## Hard constraints (from 07_DESIGN_CONSTRAINTS.md — summarised)

- Android WebView app; system fonts only (no webfonts); must work offline
  except provider/page network calls; single centred column ≤720px.
- One-handed: primary actions in thumb reach (bottom dock, bottom
  sheets, Spark parked centre-of-dock as a raised disc — that disc is
  sanctioned; everything else 14px radius).
- **Safety behaviours that must never change**: per-write approval with
  visible diffs; plan approval; path-escape blocking; destructive
  confirms that ignore backdrop taps (Escape/back = cancel only); keys
  never displayed beyond last-4, never exportable; consent-off defaults
  with redaction before recording; budget refusal *before* sending;
  "unknown ≠ false" capability labelling; honest empty states instead of
  fake function. Redesign the presentation freely — never weaken these.
- Messages: follow `05_MESSAGES.md` — calm, specific, recoverable;
  every error names cause + recovery; no codes/ids/jargon in primary
  copy (keep evidence detail behind an "advanced/details" affordance).
- TalkBack: icon buttons labelled, status never colour-alone, screen
  titles actually rendered (today missing), `[lib-0001]` needs a spoken
  form ("saved page 1"). Reduced-motion variants for every animation.

## How to treat PLANNED screens

Design them fully (all states) but label the section "Planned — not in
the current build" and never reuse their visuals to imply current
function. Where placement is an open decision (activity feed home,
Canopy's purpose, Brain's prominence), present 2–3 options with a
recommendation instead of silently choosing — see the questions list in
`PASTE_TO_CLAUDE.md`.
