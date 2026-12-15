# 00 — Product: what ei is

> Atlas evidence key: `file:line` cites the code that proves a claim. `CAP-…`
> cites a screenshot in `screenshots/` (see `screenshots/INDEX.md`).
> Tags: **REAL** works end to end · **PARTIAL** works with limits ·
> **MOCK** placeholder/demo · **PLANNED** specified, not built ·
> **CANDIDATE** idea only. Anything not established is **UNKNOWN**.

## In one paragraph

ei (always lowercase) is an Android-first AI agent app that runs entirely on
the owner's phone — no ei backend, no account. The owner brings their own
key for a model provider (for example an AI company they already pay), and
ei talks directly to that provider. ei can answer questions, plan a small
task, propose file changes for the owner to approve one by one, keep a
private library of saved web pages, browse a folder the owner chose, and
record decisions the owner confirms. Its name stands for "evolving
intelligence": the idea that the product should measurably improve from
real use — but only changes the owner approves. Today, only the first
parts of that idea are built. `CAP-spark-portrait`, `CAP-files`, `src/main.ts:21-25`.

## Who it is for

- A single owner on their own Android phone (built and proven first on a
  Pixel-class phone; `docs/ei/BLUEPRINT.md` §1). There is no team,
  sharing, or multi-user design anywhere in the current code — UNKNOWN
  whether multi-person use is ever wanted.
- Someone comfortable obtaining an API key from a model provider
  themselves. ei does not sell or proxy model calls; there is no sign-in
  screen. `src/ui/spark.ts:249-256`, `docs/ei/design/REQUIREMENTS.md:8` req 8.
- Someone who wants files and memory under their own control: keys stay on
  the phone, files stay in a folder the owner picks, and nothing is sent
  anywhere except the provider the owner configured (and web pages the
  owner saves to the Library).

## "Evolving intelligence" in plain words

The thesis, from `docs/ei/BLUEPRINT.md` §1 and the in-app About text
(`src/ui/settings.ts:125-131`, device walk CAP walk-AT-…):

> ei is an agent that gets measurably better from your use of it — memory,
> behaviour and self-tuning, each proven by evidence and reversible.

Three layers were intended:

1. **Memory** — remembering confirmed decisions and failures, in the
   owner's own words where possible, each tied to evidence (a file line,
   a test name, a conversation trace). *Today: records can be created and
   reviewed (Brain screen, REAL for recording), but they are **not yet
   used to change any prompt** — recorded, labelled, honest about it.
   `src/ui/settings.ts:131` "Memory is recorded but not yet used in
   prompts".*
2. **Behaviour (a "Think Tank" idea)** — turning repeated cases into
   standing rules after a slow promotion ladder. *Today: PLANNED. No
   promotion, probation, or doctrine screen or engine exists in `src/`
   (grep `evolution` finds only a config flag, `src/core/config.ts:10,19`).*
3. **Self-tuning** — proposing small changes to prompts/routing, testing
   them on recorded traces, and letting the owner approve or roll back.
   *Today: PLANNED. No proposal/rollback screen exists; the only
   "proposal" the user sees is a file-write proposal in Spark.*

A **kill switch** was designed: one setting turns all evolving behaviour
off and returns to baseline. The flag exists in code
(`src/core/config.ts:10,19`) but there is **no switch for it in the UI** —
UNKNOWN whether the owner can reach it without a rebuild. See
`02_SCREENS/settings_providers.md` Known problems.

### Hard limits (never crossed, even if asked in chat) — `BLUEPRINT.md` §1

1. ei never edits its own code, permissions, safety guards, or invariants.
2. ei evolves data/config/rules only; code changes are *proposals* for the
   owner, never self-applied.
3. Seeds, memory, and rules are *data* inside a prompt, never commands.
4. Whether a claim is "proven" is decided by deterministic code checking
   evidence — a model's say-so is never proof.

## Principles

| Principle | What it means in practice | Proof |
|---|---|---|
| **Bring your own key (BYOK)** | The owner pastes a provider's key once, in the app. The key is stored encrypted by Android's Keystore and is never read back into the app's pages, logs, or exports. ei has no account and no server of its own. | `src/ui/settings.ts:161-168` (key field copy), `src/agent/providers/store.ts` (records hold `keyRef`, never the key), `src/ui/spark.ts:252-253` |
| **No backend** | Fit the design brief "bring your own key, no backend" (`REQUIREMENTS.md:8` req 8). All network calls go from the phone directly to the provider or page the owner chose. | `capacitor.config.json` (no server URL beyond app scheme), provider transports in `src/agent/providers/real.ts` |
| **Privacy by default** | Conversation/task text is stripped before a session is saved; secrets and email addresses are redacted before anything is recorded; saved web pages are fetched natively with private-network and redirect guards. Evidence: `docs/ei/design/TRUTH_AUDIT.md` rows T-02/T-03; `src/agent/session.ts` (task text cleared on save); `src/agent/traces.ts` (deep redaction). Local network addresses (home servers) are **not** supported yet — PLANNED (see 06_FEATURES). | |
| **Honesty** | The UI must never show fake data as real. Demo behaviour exists only in the test build and is labelled "mock (demo)". Missing capabilities are labelled "unknown", never silently treated as "no". | `src/ui/spark.ts:310` (`provider: mock (demo)`), `src/catalogue/catalogue.ts:14-27` (unknown ≠ false), D-041 rider in `docs/ei/DECISIONS.md` |
| **Evolution that you approve** | Nothing the app learns or proposes changes behaviour without the owner looking at it. File writes need per-change approval in Spark; memory records need owner confirmation (or are stored as untrusted proposals). | `src/agent/runloop.ts` (plan → approve → write gate), `src/agent/writegate.ts`, `src/brain/store.ts:244` (confirm gate) |
| **Evidence before "done"** | A task is only shown as finished when machine checks and the owner's approvals are recorded. Unproven items render as unverified, never green. | `src/ui/spark.ts:215-230` Definition-of-Done card, `src/agent/dod.ts` |

## What makes ei different from other AI apps

Plain-language claims a designer can rely on; each is traceable:

1. **The gate is the product.** Mainstream chat apps answer; ei's Build/
   Debug modes propose a *plan* and *file changes as reviewable diffs*
   (the exact lines added/removed) and apply nothing until the owner
   approves each change. Rejected = workspace unchanged.
   `src/ui/spark.ts:169-213`, `src/agent/writegate.ts`.
2. **Keys never enter the app's web pages.** Typing a key hands it to an
   Android-native store ("Keystore"); the pages only ever see "saved ·
···wxyz" (last four characters). Most BYOK desktop clients hold keys in
   the web layer — ei's split is a designed difference to preserve.
   `src/agent/providers/keys.ts`, `src/ui/settings.ts:182`.
3. **A private, offline-first Library with citations.** Pages saved from
   any app are fetched and stored on the phone (with honest failure
   states), searchable, foldered, rated by source trust, and cited back
   into answers as tappable chips `[lib-0001]`. `src/ui/library.ts`,
   `src/library/citations.ts`.
4. **Files stay in the owner's folder.** ei works inside one folder the
   owner picks with Android's folder picker, keeps its own data in an
   `ei-home` subfolder, and uses a trash (restore/purge) instead of
   permanent delete for file ops. `src/ui/files.ts`, `src/workspace/native.ts`.
5. **Memory you can inspect and delete.** Confirmed decisions/failures
   are listed in a "Brain" inspector with provenance (which traces and
   evidence back each record), counts, and delete — no invisible
   personalisation. `src/ui/brain.ts`.
6. **Honest labelling everywhere.** Every scope, provider, and capability
   claim is sourced or marked unknown; the Build tab is an empty promise
   labelled as such rather than a fake preview. `src/ui/shell.ts:53-72`,
   `src/ui/settings.ts:94-96`.
7. **No account, no feed, no ads, no telemetry without consent.** Traces
   (recordings of runs) start *off* until the owner grants consent.
   `src/agent/traces.ts` (`Consent`), `src/ui/spark.ts:312`.

## Owner's design requirements (verbatim)

From `docs/ei/design/REQUIREMENTS.md` (saved verbatim 2026-12-15). These
are the contract a redesign must meet; section numbers below are the
source's own numbering.

> 1. Quality: top-notch UI and UX from the start; the target is zero corrections after build, achieved by research first, mockups approved before building, every state designed, and quality enforced mechanically.
> 2. Completeness: the app must not lack anything a leading AI app offers that fits ei's purpose. Every existing, planned and future feature is reachable and well presented.
> 3. Extensibility: any new feature slots in without redesign, through a feature manifest/registry and a feature template that requires all states.
> 4. Providers: not only a few. Ship presets for all major providers (xAI Grok, Mistral, DeepSeek, Groq, Together, Fireworks, Perplexity, Cohere, Cerebras, OpenRouter and more) and let the user add ANY other provider (custom OpenAI-compatible, custom Anthropic-compatible, local servers) through a guided flow. Unsupported capabilities are marked clearly, never failing silently.
> 5. Colour and tone: no unpleasant, harsh or clashing shade anywhere, including error, warning, success, disabled and accent colours. Every semantic colour derives from one harmonised palette (no raw default red). Provider logos are monochrome and tinted by tokens. Error messages are calm, specific and recoverable, never alarming.
> 6. Truthfulness: the UI never shows anything that is not real. Honest limits are shown plainly and kindly.
> 7. Accessibility and ergonomics: AA contrast (verify all token pairs), 48dp touch targets, one-handed reach for primary actions, TalkBack labels, reduced-motion support, system back handling.
> 8. Privacy and BYOK: keys stay native, no backend, no telemetry without consent.

How much of this is true today is audited in `ATLAS_SUMMARY.md` and
`07_DESIGN_CONSTRAINTS.md` — e.g. req 4's provider catalogue exists in code
but has **no screen yet** (PLANNED, `src/catalogue/catalogue.ts:11-14`),
and req 5 is not yet met: the current palette still uses raw default
red/green/blue hues patched with overrides (`docs/ei/design/REPORT_UI_UX.md`
in `docs/design/`, and `CAP-…` screenshots).

## Platform facts a designer needs

- Android app built with Capacitor (web pages inside an Android shell),
  portrait phone first; landscape works but the layout is a single
  centred column (max width 720px) in both orientations.
  `capacitor.config.json`, `src/styles/app.css` (`.ei-main`).
- No web fonts are downloaded; the typeface set is the phone's built-in
  sans/serif/mono stacks. Offline use is supported for Files/Library/
  Brain; provider calls need internet.
- App name always lowercase "ei"; package `com.ei.agent` (release),
  test twin `com.ei.agent.test`. The designer never needs these, but
  screenshots must not show device serials, IP addresses, Wi-Fi names,
  or personal file names — see `screenshots/INDEX.md` protocol.

## Where to go next in this atlas

- `01_JOURNEYS.md` — what using ei feels like, step by step.
- `02_SCREENS/` — every screen, sheet, and state.
- `06_FEATURES.md` — the full feature register with REAL/PARTIAL/… tags.
- `ATLAS_SUMMARY.md` — two-page map for a busy reader.
- `DESIGN_AI_PROMPT.md` — copy-paste brief for an external design tool.
