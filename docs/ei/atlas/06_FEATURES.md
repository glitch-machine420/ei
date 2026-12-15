# 06 — Feature register (full, tagged) + where planned features would live

Tags: REAL / PARTIAL / MOCK / PLANNED / CANDIDATE (proof in right column).
`docs/ei/design/FEATURES.md` is the source inventory but is partly stale
(it still lists the real-provider adapter as missing — the atlas corrects
it from code). "Lives in" = the screen/panel the designer should design it
into.

## REAL today

| Feature | Lives in | Proof |
|---|---|---|
| Splash + shell (header/dock, 4 tabs) | all tabs | shell.md |
| BYOK presets (OpenAI, Anthropic, Gemini, OpenRouter) + custom OpenAI-compatible; Keystore keys; validate (1 GET); model fetch+cache 30m; pick default; activate; delete-with-confirm | Settings sheet | settings.ts, validate.ts, registry.ts; walk |
| Ask mode (real provider, library search, citations) | Spark | spark.ts, runloop.ts; V3 device proof |
| Build/Debug plan→approve→write-gate→flush→verify→DoD | Spark | runloop/writegate/dod; E1 evidence |
| Budget governor (native day counter + task cap check pre-send) | Spark (check) + native | budget.ts, EiKeysPlugin.java — **caps UI missing (PARTIAL)** |
| Files: root pick/ack, browse, preview, new folder, ei-home init, copy/move w/ progress+pause, rename*, trash/restore/purge, conflict-safe | Files | files.ts, walk (*rename via row menu flow in code) |
| Library: share intake, paste composer, native SSRF fetch (2MB), dedupe, folders, tiers, metadata-only, private/TLS/over-cap honest failures, BM25 search, citations, snapshots | Library + Spark attach | library.ts/pipeline.ts; walk |
| Brain: consent, confirmed records, inspector, provenance, delete, DNA derivation, snapshots | Settings→Brain | brain.ts; walk |
| Session restore (7d, task-stripped) display-only | Spark | session.ts |
| Themes ×5 persisted | Settings | prefs.ts/themes.css; walk swatches |
| Traces recorder (record-only, redacted) — **no consent UI, no viewer** | (advanced chip text) | traces.ts — PARTIAL |

## PARTIAL (works, with stated limits)

| Feature | Limit |
|---|---|
| Mock provider demo | Twin/debug builds only, labelled; release has none (correct) |
| Run workspace | Snapshot at run start (≤256KB top-level text); flush-back diffs; reads during run don't see mid-run writes |
| Streaming | Native SSE transports exist; UI renders final text only |
| Capability badges | text/image/stt sourced; image/STT adapters mostly absent → "unknown" |
| Mic chip | Disabled stub when provider claims STT ("adapters land later") |
| Advanced chips | Flag exists, toggle UI missing → unreachable |
| Brain→prompt injection | Records stored, **not injected** (honest-off) |
| Folder mentions `@` | Folder-name matching only; silent miss on typo |
| Library tiers | Label weighting only; no tier-first browsing |

## MOCK (placeholder/demo presented as such)

| Feature | Where | Note |
|---|---|---|
| Build tab | Dock tab | Honest "coming next" empty state, zero fake function |
| MockProvider canned replies | Twin Spark runs | Labelled "(demo)"; scenarios keyed off task keywords (reject/escape) |

## PLANNED (specified, not built) — designer must design these as new

| Feature | Spec source | Lives in (design target) |
|---|---|---|
| **Provider catalogue** (330-provider models.dev snapshot; preset picker w/ verification tier + capability sources; consented refresh) | PROVIDER_SYSTEM_SPEC; catalogue.ts (data REAL, UI absent) | Settings → Add provider (catalogue picker replaces kind dropdown) + Provider detail capability editors. **PARTIAL data / PLANNED UI** |
| **Budget governor UI** (day/task caps, usage, calm warnings) | FEATURES must; UI_PORTS BudgetPort | Settings → Providers (per-provider + global) and a usage line on Spark composer. Engine REAL, UI MISSING |
| **Activity feed** ("what ei did" with undo, risk-tier shown per entry) | FEATURES must; UI_PORTS ActivityPort | New surface: designer choice — recommend a 5th dock entry is *not* assumed; spec-neutral options: Spark history panel or Library-adjacent. **Decision needed (see PASTE_TO_CLAUDE Q)** |
| **Risk tiers** (published: needs approval vs auto) | FEATURES must; ActivityPort tier policy | Spark mode area (policy summary) + Settings policy editor. Today: ALL writes need approval (tiers publish = documentation of that) |
| **Crew with skeptic reviewer** (builder + skeptic with veto-visible dissent) | FEATURES should | Spark run view: crew strip on plan/write cards showing dissent. No multi-agent code exists |
| **Overnight evolution** (scheduled proposals, budget-gated, morning review queue) | FEATURES should; BLUEPRINT EvolutionEngine | Evolution review surface (new; pair with Brain inspector sibling view). Engine absent |
| **Build & preview** (sandboxed preview, error view, Spark handoff) | FEATURES should; Builder port in UI_PORTS family | Build tab (exists as promise). Zero builder code |
| **Canopy** (seed→tree memory metaphor; ei-home/canopy folder exists) | BLUEPRINT Canopy seed shape | UNKNOWN placement — folder exists, no screen/concept in UI. Designer must ask (Q in PASTE_TO_CLAUDE) |
| **Voice** (input/output, Android speech, labelled permissions) | FEATURES should | Spark composer (mic button — chip stub exists in provider detail only) + answer read-aloud |
| Local/LAN providers (labelled exception, raw-socket design) | LOCAL_LAN_SPEC (design only, impl. deferred V6b) | Add-provider custom flow (warning-labelled) |
| Guided add-provider, URL auto-detect, config import/export, multi-key/fallbacks | PROVIDER_SYSTEM_SPEC | Settings add flow |
| Deterministic capture mode (EI_CAPTURE) | CAPTURE_MODE_SPEC | dev-only, no user screen |
| Evolution engine / Think Tank / injection enablement | BLUEPRINT §3, BRAIN_SPEC | Engine absent; Brain inspector is the near neighbour |
| Embeddings/hybrid retrieval | FEATURES later | Library search internals (invisible) |
| Scheduled tasks/check-ins | FEATURES should | New surface UNKNOWN |
| Streaming UI render | UI_PORTS subscription note | Spark messages |

## CANDIDATE (ideas, no spec yet)

Per FEATURES.md candidates not already above: evolving model routing
(needs traffic+evals), seed packets (capture-mode dependency), projects as
containers (folders are the seed), per-mode provider defaults.
UNKNOWN whether owner still wants each — confirm before designing.

## Extensibility contract (req 3)

Feature registry spec (`FEATURE_REGISTRY_SPEC.md`): every feature ships a
manifest (id, entry points, required states: first-run/empty/loading/
populated/error/offline/permission/busy/success) — the 02_SCREENS template
in this atlas mirrors it. New features must slot in without redesign:
dock is fixed at 4 today; adding a 5th tab or a Settings sibling view
(Brain pattern) are the proven extension seams.
