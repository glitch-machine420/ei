# ei PRODUCT ATLAS — full concatenation

Reading order: 00 → 01 → 02_SCREENS → 03 → 04 → 05 → 06 → 07 → 08 → screenshots index → summary → design prompts → paste-to-claude.


===== 00_PRODUCT.md =====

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



===== 01_JOURNEYS.md =====

# 01 — Journeys: using ei end to end

Numbered steps. Each step names the **screen** and the **result**. Tags and
proof follow 00_PRODUCT. Sample values are invented. Where the device walk
(2026-12-16, twin build) confirmed a step, it says so; otherwise the step is
code-proven (`file:line`) and marked as such. A designer must not assume a
step the atlas marks PARTIAL works more smoothly than written.

Journeys: J1 first run · J2 add a provider (preset) · J3 add a custom
provider · J4 ask a question · J5 run a task, approve a write, see it in
Files · J6 reject a plan/write · J7 save a link from another app ·
J8 ask using Library items · J9 browse and move files · J10 review/delete
memory (Brain) · J11 approve/revert an evolution proposal ·
J12 hit a budget cap · J13 recover from a failed page fetch ·
J14 export/import data · J15 change theme / find advanced chips.

---

## J1 — First run (no provider, no folder)

**Happy path**
1. **Splash** (`data-testid=splash`, `src/main.ts:55-70`): wordmark "ei" +
   tagline "evolving intelligence". Result: fades after ~850 ms (250 ms with
   reduced motion). User cannot tap anything yet — no skip.
2. **Spark** (`#/spark`, default route `src/main.ts:21-25`): mode segments
   ask/debug/build, mode description, composer ("ask ei to do something…"),
   a note "No provider yet… add a provider" with a button
   (`src/ui/spark.ts:249-256`). Result: the owner understands step one is
   adding a provider. Header shows only the settings gear (model/providers
   chips hidden with no provider).
3. Owner taps **add a provider** → **Settings** sheet opens on Providers
   list (empty state) → **add provider** → **Add provider** form. Continue
   at J2.
4. Back in Spark, owner types a task and taps **run** *before* adding a
   provider: composer stays, a note appears: "No provider configured yet…
   Nothing was sent." (`src/ui/spark.ts:405-410`).

**Failure paths**
- Empty task + run: silent no-op (`spark.ts:400-401`) — no message. Known problem.
- No folder chosen yet: Spark still runs against an in-memory demo
  workspace, labelled only if advanced chips are on (they are unreachable —
  see J15). Files tab meanwhile shows "no folder chosen" with **choose
  folder** (`src/ui/files.ts:251`). The two tabs disagree; owner must infer.

**What the user feels:** invited, slightly confused about which "first step"
(Files folder vs provider) matters. No onboarding walkthrough exists — UNKNOWN
intentional.

## J2 — Add a provider (preset: OpenAI/Anthropic/Gemini/OpenRouter)

1. **Settings gear** (header, all tabs) → sheet **Settings / Providers**.
   Empty: "No providers yet." + **add provider**, **brain**
   (`src/ui/settings.ts:116-142`). Device walk confirmed list + theme
   swatches + About.
2. Tap **add provider** → **Add provider** form: *kind* dropdown (OpenAI,
   Anthropic, Gemini, OpenRouter, OpenAI-compatible), *name* (prefilled
   from kind, editable), *base URL* (prefilled, editable), *API key*
   (password field). Copy: "Validation spends no tokens: it reads the model
   list with one GET." (`settings.ts:146-175`).
3. Paste key → **save and validate**. Result: key handed to native Keystore;
   one authenticated GET to the provider's model list. Valid → provider row
   shows name, "custom/preset · saved ····wxyz", default model name,
   capability chips (text/image/stt with source). Invalid key → calm
   classified verdict in place ("key rejected (401)…" style strings are
   generated by `src/agent/providers/validate.ts` — see 05_MESSAGES).
4. Tap the provider row → **Provider detail**: key status, default model,
   **validate**, **fetch models**, model list (search box; cached 30 min),
   mic chip ("no speech-to-text" unless provider reports it), **delete
   provider** with two-step confirm inside the sheet.
5. Pick a model in the list → it becomes the default; header model chip
   shows its name on every tab.

**Failure paths:** no key typed → validation refused before send; unreachable
provider → "could not reach…" classified message + **use anyway** option on
the validate button (owner can save unverified — labelled). Delete needs an
extra confirm tap; backdrop/Escape cancels it without deleting (device
walk G4 precedent, `scripts/checks/g4-settings-interact.js`).

**Feel:** trustworthy ("my key never appears again"), but the form is dense
for a first-timer: kind/name/base URL/key at once, no step-by-step.

## J3 — Add a *custom* provider ("any other provider")

Same as J2 with kind **OpenAI-compatible** (`settings.ts:152-160`):
1. Owner must supply name + base URL themselves. Sample invented values:
   name `Home LLM`, base URL `https://llm.example-home.test/v1` (a real
   owner would type their server's address; local/home-network addresses
   are **not** accepted on a release build — see J12 note and
   06_FEATURES "local/LAN").
2. Save+validate probes the model list; fetch models fills the picker.
3. Failure mode unique to custom: wrong base URL → classified refusal;
   there is **no** "show me the exact URL that will be called", no
   Anthropic-compatible flavour, no paste-a-URL-and-detect, no config
   import — all PLANNED (`docs/ei/design/specs/PROVIDER_SYSTEM_SPEC.md`).

**Tag:** custom OpenAI-compatible add = **REAL** (walked: kind-select switch,
custom name/address fields). Anthropic-compatible custom, URL auto-detect,
multi-key, per-provider budgets in UI = **PLANNED/MISSING**.

## J4 — Ask a question (Ask mode)

1. Dock **spark** (centre) → segments **ask** → description under it.
2. Type "What is Project DNA in ei?" → **run** (button bottom-right of
   composer, labelled `running…` while busy, `spark.ts:307`).
3. Status line `asking the provider…` (`spark.ts:318`), then the answer
   appears as plain text (assistant messages only; the owner's own words are
   not echoed back — `spark.ts:319-322` renders assistant only).
4. Library citations in the answer render as tappable chips `[lib-0001]`
   (`spark.ts:232-244`); tapping opens that Library item (J13 detail).

**Failures:** provider error mid-run → red status line with the classified
message (`spark-error`, `spark.ts:315,451-455`) and the run stops; nothing
is half-applied (Ask never writes). Empty task → silent no-op.
**Feel:** calm and fast in Ask; but no streaming text today (answer appears
at once) — device proof showed streaming transports exist, UI renders final
text only. PARTIAL.

## J5 — Run a task, approve a write, see it in Files (Build/Debug)

1. **spark** → segment **build** (description: "Full access, still through
   the plan card and the write gate." `src/agent/modes.ts` via
   `spark.ts:299`). Type "Create a file notes/hello.txt saying hello" → **run**.
2. **Plan card** appears (`plan` kicker, title, rationale, numbered steps) +
   **approve plan** / **reject** and status "plan ready — waiting for your
   approval" (`spark.ts:173-185`, `runloop.ts` start→awaiting_plan).
3. Approve → **write card(s)**: kicker "new file"/"write gate", path,
   unified diff (`@@ … @@`, green/red lines in current look), **approve &
   apply** / **reject** per file (`spark.ts:198-213`).
4. Approve & apply → machine check runs; **Definition of done** card lists
   three items (plan approved · change applied · verified) each
   pass/fail/unverified (`spark.ts:215-230`). Status: "done — verified".
5. Switch to **Files**: the approved file is in the chosen folder
   (flush-back `spark.ts:107-126` writes changed files to the native root;
   reads during a run see the run-start snapshot, 256 KB cap `spark.ts:85`).
   Device walk: a prior approved write shown in session state; flush proven
   in E1 evidence (`evidence/device/e1-4-approved.png`).

**Failures:** path escaping the folder → run blocked, status "blocked —
…" and nothing written (`runloop.ts` approvePlan SecurityViolation branch).
**Feel:** the signature ei moment — deliberate, inspectable; slower than a
chat app by design. Main calm-path friction: diffs use `@@` hunks (jargon).

## J6 — Reject a plan or a write

1. Plan card **reject** → status "plan rejected — nothing was changed",
   plan chip reads "plan rejected" (`spark.ts:182`, `runloop.ts` rejectPlan).
2. Write card **reject** → status "change rejected — the workspace is
   unchanged" (`runloop.ts` rejectWrite); other pending writes remain? —
   code sets phase `rejected` immediately; remaining pending writes are
   shown with their status chips but no longer actionable in that state.
   Designer note: UNKNOWN whether "reject one, keep reviewing rest" is intended.
3. No undo needed: nothing was applied. Re-run to try again.

**Feel:** safe. Wording is plain and reassuring.

## J7 — Save a link from another app (Share)

1. In any app, choose **Share → ei**. Android share sheet → ei opens on
   **Library** with a **share sheet** preview (`data-testid=share-sheet`):
   domain, URL, optional "your take" field, **save** / **cancel**
   (`library.ts:378-400` renderShareSheet-ish; walk: share-sheet proven in
   E4a device evidence).
2. Save → item appears instantly at top (or in the last-used folder) with a
   status dot; an **undo** snack offers undo (`library-undo`).
3. Native fetch runs in background: dot → indexed (title/excerpt appear) or
   failed (see J13). Item row shows domain, title/take, relative time,
   trust tier ("NO RATING YET" until rated), **select / move / delete**.

**Failures:** non-link shared text → refused with reason in the sheet
(`library.ts:515-…` intake); duplicate URL → merged into existing item
("retry scheduled" state). **Feel:** fast and forgiving — exactly the
"save now, read later" promise.

## J8 — Ask using Library items

1. **Library** → **select** one or more cards → selection bar appears:
   "N selected" + **Ask agent with these** (`library.ts:202-213`).
2. Tap it → jumps to **Spark**, composer shows scope chips
   (`[lib-0001] @Reading`, attached chips with ×, `spark.ts:279-284`) and
   the task text carries the library scope prefix invisibly
   (`buildScopedTask`).
3. Alternatively in Spark: **Attach from Library** → checklist of items
   (device walk: picker with close button, empty-library note) or type
   `@FolderName` in the composer to scope a whole folder
   (`@` chip appears live while typing, `spark.ts:381-393`).
4. Run (Ask mode typical) → answer may cite `[lib-…]` chips; tap a chip →
   back to Library with that item's detail open (`spark.ts:374-379`).

**Failures:** metadata-only/private items are excluded from search with the
reason kept on the item; empty library → picker shows guidance, no crash.
**Feel:** powerful; the invisible scope prefix in the composer text is a
known confusion source (old audit).

## J9 — Browse and move files (Files tab)

1. **Files** first visit: root card — "internal · <folder name> ·
   read/write · N entries" + **choose folder** (Android picker, persisted)
   (`files.ts:251-256`). Broad-root warning card may appear with
   **choose another folder** / **use this folder anyway** (`files.ts:94-101`).
2. Listing: folders first (▸), files with size; breadcrumbs show current
   path (`Crumb` label device-walked as folder name). Row **···** opens the
   **row menu** sheet: copy / move / rename / delete-to-trash (walk: menu +
   dest/conflict/confirm sheets exist, `files.ts:177-238`).
3. Move/copy: **destination sheet** lists folders → "move here"/"copy
   here"; name clash → **conflict sheet** (overwrite it / cancel). Progress
   card shows percent + pause/resume/cancel while copying (`files.ts:123-147`).
4. Tap a file → **preview card** at page bottom with its text (device walk:
   preview `file-preview` on a small .txt). **new folder** creates a folder
   via a plain OS `window.prompt` dialog; **create ei-home** sets up ei's own subfolders;
   **trash** toggles the trash view (restore / purge per item, purge needs
   confirm).

**Failures:** root lost/permission revoked → error status + re-pick path;
copy cancelled mid-way leaves the destination as-is (state card shows
cancelled). **Feel:** competent file manager, but two-step actions (menu →
destination) and tiny "···" targets are the top friction (old audit).

## J10 — Review and delete memory (Brain)

1. Header gear → **brain** button (Settings sheet) → **Brain inspector**
   (`brain.ts:29-68`): consent line ("recording: granted · turn recording
   off" or unset state), counts line ("active 2 · proposed 0 · deleted 0 ·
   log 4"), "DNA lines N", record list.
2. Tap a record → detail: full text, kind/status chips, provenance
   ("traces: … evidence: …"). Walk confirmed list renders seeded demo
   records; detail testids `brain-text`, `brain-provenance`.
3. **delete** on a record → inline confirm ("delete this record? …") with
   **keep it** / **delete** (`brain.ts:87-96`). Deleted records remain
   counted as deleted (append-only log); counts update.
4. **refresh** reloads; **export snapshot / import latest** move the memory
   log as a hash-chained file in `ei-home/brain` (J14).

**Failures:** corrupt/too-new log → "memory is not fully trusted: …" banner,
usable records still listed (`brain.ts:55`). **Feel:** transparent and
owner-controlled. Note: records are created only via owner confirmation in
code paths — there is **no in-app "remember this" button** today (UNKNOWN
where creation should live; creation happens through the agent confirm
flow / debug seam only).

## J11 — Approve or revert an evolution proposal

**There is no such journey today.** No proposal screen, no generation
counter in the UI, no rollback button exists (`grep evolution src/ui` →
only the About sentence). The closest real journeys are J5/J6 (plan/write
approval) and J10 (memory confirm/delete). Evolution proposals,
shadow-test results, promote/rollback = **PLANNED**
(`docs/ei/BLUEPRINT.md` §3 `EvolutionEngine`; `docs/ei/design/specs/`).
A designer must design this as a new surface; see 06_FEATURES "overnight
evolution" CANDIDATE/PLANNED placement. Do not mock it as existing.

## J12 — Hit a budget cap

1. Owner (today: only via a native setting with **no UI** — see Known
   problems) has a daily/task token cap set; Spark **run** with a real
   provider first asks the governor (`spark.ts:413-420`).
2. Cap reached → run does not start; note: "Budget reached: daily budget
   reached (N tokens). Raise the cap in Settings → Providers or wait for
   tomorrow. Nothing was sent." (`spark.ts:416`).
3. Native transport also refuses before opening a socket once the day cap
   is hit (`EiKeysPlugin.java` budget gate, D0-017/V-003 evidence).

**Failure in the failure path:** Settings → Providers contains **no cap
control** (grep `budget` in `settings.ts` → only capability badges), so the
message sends the owner to a door that isn't there. Cap defaults are 0 =
unlimited (`budgetDayCap` default 0, native) — so hitting a cap requires a
cap set outside the UI. Tag: governor **REAL** (native+Spark check),
cap-setting UI **MISSING**. Feel: calm wording, dead-end action.

## J13 — Recover from a failed page fetch (Library detail)

1. Item card shows failed dot; tap card → **item detail** panel
   (`library-item-detail`): title/domain, status sentence, excerpt area.
2. By failure class the panel offers: **Retry** (refetch), **Save as
   metadata only** (keep title/domain, drop page text), or an explanation
   ("this site could not be verified securely on this phone" for
   `tls-chain-untrusted`; "page too large" over the 2 MB cap; explicit
   messages in `src/library/pipeline.ts` — see 05_MESSAGES).
3. Retry → dot cycles fetching → indexed/failed again. Metadata-only →
   item stays usable for organisation, excluded from answer search with
   reason shown.

Device-proven classes: tls-chain-untrusted (several major sites, honest
classification D0-010…012), over-cap, private-network refusal.
**Feel:** honest and recoverable; the strongest truthfulness moment in the app.

## J14 — Export or import data

1. **Brain**: export snapshot / import latest (J10) — writes/reads
   `ei-home/brain/snapshot-<ts>.jsonl`, hash-chained; tampered lines are
   quarantined, good prefix loads (`brain.ts:98-130`).
2. **Library** settings (gear on Library): **export snapshot / import
   latest** — same pattern in `ei-home/library` (`library.ts:706-740`).
3. **Providers**: no export/import of provider configs (keys excluded by
   design in the spec) — PLANNED (`PROVIDER_SYSTEM_SPEC.md` §Add-provider 4).
4. **Whole-app backup/restore, files export**: UNKNOWN/MISSING — no journey.

**Failures:** no snapshot → "no snapshot found"; refused import shows reason
and keeps current data. **Feel:** technical (filenames, "quarantined") —
needs plain-language redesign.

## J15 — Change theme; find the advanced chips

1. Settings → **theme** swatches: nightshift / alabaster / obsidian /
   coastal / midnight (device walk: five swatches, active ring). Tap →
   whole app restyles instantly; choice persists (`prefs.ts`).
2. "Advanced" chips (Spark: provider/workspace/traces/library status row,
   `spark.ts:309-314`; header providers chip hidden by the same flag,
   `settings.ts:485`) are gated by `advancedVisible()` — but **no control
   in any rendered screen toggles it** (handler exists at
   `settings.ts:266`, zero `data-toggle-advanced` elements rendered —
   device walk + grep). Owner cannot reach these states today. Tag: MOCK-
   adjacent dead wiring; designer must place the toggle or remove the gate.



===== 02_SCREENS/brain_inspector.md =====

# Screen: Settings — Brain inspector (memory list + consent)

- **Name / route / entry / exit:** Settings sheet view. Entry: **brain**
  button on Providers list. Exit: **close** (sheet), record tap → detail.
- **Purpose / job:** "Show me exactly what ei remembers, and let me stop
  recording."
- **Status:** REAL. Proof: `src/ui/brain.ts:29-68`; walk: list with 2 demo
  records, consent line, counts, DNA line; `CAP-brain-list`.
- **Layout today (top→bottom):** "BRAIN" + "N records" → consent note
  (`brain-consent`: "recording: **granted/unset/denied** · turn recording
  on/off") → [corrupt banner if log untrusted] → counts mono line
  (`brain-counts`: "active A · proposed P · deleted D · log L") → DNA mono
  line (`brain-dna`: "DNA lines N [· stale]") → notice strip → record rows
  or empty note → **refresh / export snapshot / import latest / close** →
  snapshot jargon note.
- **Content/data:** Record row: "`dec-0001` · Title", meta "decision ·
  high · owner · 2026-12-14", status chip. Sample values are the seeded
  demo pair (see INDEX). DNA = derived principle lines from active
  decisions (`deriveDna`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Consent toggle | "turn recording on/off" | Grant/revoke brain recording consent | `setBrainConsentFromUi` brain.ts:134 | toggle (reversible) | label flips granted↔denied | unset initial state shown plainly |
  | Record row | id + title | Open record detail | brain_record.md | none | detail view | — |
  | Refresh | "refresh" | Reload store view | re-render | none | counts/rows update | corrupt → banner stays |
  | Export snapshot | "export snapshot" | Write hash-chained JSONL to ei-home/brain | `exportBrainSnapshot` brain.ts:98 | none | notice w/ count+path | empty → "nothing to export yet"; fail → "export failed: …" |
  | Import latest | "import latest" | Replace memory from newest snapshot | `importLatestSnapshot` brain.ts:113 | **no confirm in code** | notice w/ quarantine count | refused → keeps current + reason |
  | Close | "close" | Close Settings sheet | sheet close | — | sheet hides | — |

- **States:** First-run empty: "Nothing recorded yet. Memory records
  decisions and failures only after you confirm them." Corrupt/too-new
  log: "memory is not fully trusted: <reason>" banner, records still listed.
  Loading: append-only log reload. Offline: all local. Permission/consent
  denied: toggle shows denied; recording paths elsewhere honour it.
- **Rules/edge:** Records are never edited; status changes are new log
  events (04_DATA). Consent here governs *Brain recording*; run *traces*
  have a separate consent with **no UI** (spark.md) — two systems, one word.
- **Known problems:** Counts/DNA/log jargon unexplained; import destructive
  silently; no search/filter; proposed records (awaiting owner confirm)
  only reachable via agent confirm flow — no in-app create/confirm button
  in this inspector (creation entry UNKNOWN by design today).
- **Planned changes:** Memory-in-prompts wiring — PLANNED (`BRAIN_SPEC.md`).



===== 02_SCREENS/brain_record.md =====

# Screen: Settings — Brain record detail (+ delete confirm)

- **Name / route / entry / exit:** Settings sheet sub-views. Entry: record
  row tap (detail); **delete…** (confirm). Exit: **back** / **keep it**.
- **Purpose / job:** "Read one memory fully — including why it's believed —
  or delete it."
- **Status:** REAL. Proof: `brain.ts:71-96`; walk opened detail +
  delete-confirm testid states; `CAP-brain-record`.
- **Layout today:** Detail: kicker = record id, mono status right; title
  note (bold); text note (`brain-text`); meta mono ("kind decision ·
  confidence high [· (unverified)] · by owner · scope global"); provenance
  mono (`brain-provenance`: "traces: … / evidence: …" or "none");
  [supersedes line]; **back**, **delete…**. Confirm: "delete record"
  kicker, warning note naming id + consequences ("removes it from memory,
  from the graph and from Project DNA. This cannot be undone."), title
  note, **keep it**, primary **delete**.
- **Content/data:** Full record fields (04_DATA BrainRecord): text,
  kind/confidence/createdBy/scope, provenance trace ids + evidence refs
  (typed refs like `test:provider-logs`, `file:path#Lx-Ly`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Back | "back" | Return to inspector list | `data-brain-back` | — | list view | — |
  | Delete… | "delete…" | Open delete confirm view | `data-brain-delete` | this opens confirm | confirm view | — |
  | Keep it | "keep it" | Abort deletion | back | — | list/detail returns, record intact | — |
  | Delete (confirm) | "delete" | Append delete event; record leaves active views | `data-brain-confirm-delete` → store.delete | **irreversible** (event-sourced: counted as deleted) | notice + counts update (deleted+1) | backdrop does not dismiss; Escape cancels to list |

- **States:** Missing record → falls back to list (code). Unverified flag
  shown inline. Corrupt log banner lives on parent view. Offline: fine.
- **Rules/edge:** Delete is a log event, not erasure of history bytes —
  snapshot export includes it; "deleted" counts persist. Superseded-by
  shown when present; no UI to supersede/confirm from here today.
- **Known problems:** Provenance refs are raw ids (`tr-…`, `test:…`) with
  no tap-through (traces viewer does not exist in UI); "graph/Project DNA"
  jargon in confirm; no confirm/supersede actions for proposed records.
- **Planned changes:** Trace viewer, memory confirm flow — PLANNED/CANDIDATE.



===== 02_SCREENS/build_soon.md =====

# Screen: Build tab (coming-soon empty state)

- **Name / route / entry / exit:** Build tab, `#/build`
  (`data-testid=build-soon`). Entry: dock **build**. Exit: dock tabs only.
- **Purpose / job:** "Promise the future builder honestly, without faking it."
- **Status:** MOCK-by-design (honest placeholder). Proof: `shell.ts:53-72`
  PLACEHOLDERS.build; walk tapped tab: empty state only; `CAP-build`.
- **Layout today:** Centred empty block: wordmark, H1 "Build is arriving",
  paragraph describing the locked-down preview / honest error view /
  Spark-plan handoff, chip "coming next".
- **Content/data:** marketing copy only (05_MESSAGES verbatim there).
- **Actions:** none on the tab itself. Dock navigation only.
- **States:** Always this state. First-run/populated/error identical.
  Offline/permission identical.
- **Rules/edge:** Truthfulness rule: nothing on this tab may look
  functional. Copy explicitly says so ("Nothing about this tab is faked").
- **Known problems:** A whole dock slot spent on a promise (owner-ratified
  strategy "arrives finished or not at all", D-042); landscape shot shows
  vast empty column (fine, but designer may reallocate when Builder lands).
- **Planned changes:** Full Builder (preview sandbox, build graph, error
  view) — PLANNED, specs `docs/ei/design/specs/BUILDER_SPEC.md`-family
  (see 06_FEATURES placement).



===== 02_SCREENS/files.md =====

# Screen: Files

- **Name / route / entry / exit:** Files tab, `#/files`. Entry: dock
  **files**. Exit: dock tabs; row tap previews in place (files_preview.md);
  row **···** opens row menu.
- **Purpose / job:** "Show me my folder, preview a file, and move things
  around without breaking anything."
- **When/how used:** Frequent check-ins; one-handed browsing; destructive
  actions deliberately two-step (menu → confirm).
- **Status:** REAL. Proof: `src/ui/files.ts`; device walk (root card,
  listing, preview, trash — all tapped); `CAP-files-home` (inside ei-home).
- **Layout today (top to bottom):** [status/error strip] → root card:
  broad-root warning *or* chips row (kind · folder name · read/write ·
  entries count) → breadcrumb path (root crumb + segments, tappable) →
  action row (**new folder**, **create ei-home**, **refresh**, **trash**) →
  inline name-entry card when creating (seen in walk as dest-style form) →
  trash view if open → transfer card if copying → file list (folders ▸
  first, then files with size) → preview card if a file is selected.
  No-root state replaces listing with a card + **choose folder**.
- **Content/data:** Root name (sample: `Documents`), entry counts
  (sample: `14 entries`), each row: name + `folder` or human size
  (`16 B`, `7.4 KB`). Lists are capped by native layer (UNKNOWN exact cap
  from JS side; native `entryCount` may be -1 unknown).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Choose folder | "choose folder" / "choose another folder" | Android folder picker; persists root | `pickRoot` native via files.ts:251 | none | chips update | picker cancel → quiet; permission revoked later → error strip + re-pick |
  | Use anyway | "use this folder anyway" | Acknowledge broad-root warning for this root | files.ts:101 (`root-broad-ack`) | one tap ack | warning becomes slim status strip | reappears for a new broad root |
  | Breadcrumb crumbs | path segments | Jump to that level | `data-nav` files.ts:83-87 | none | listing reloads | stale path → error strip |
  | Folder row | name + "folder" | Enter folder | `data-dir` files.ts:111,297 | none | breadcrumb grows | deleted meanwhile → error |
  | File row | name + size | Preview (preview card loads text) | `data-file` → `openFile` + `readText` | none | preview card at bottom | unreadable/binary → error text in preview (code) |
  | Row menu ··· | "···" (aria "actions") | Open row-menu sheet | files_row_menu.md | per action | modal sheet | tiny target (see Known) |
  | New folder | "new folder" | OS prompt dialog (`window.prompt('folder name')`, files.ts:459) → creates folder in current dir | `EiWorkspace.mkdir` (native) | prompt Cancel = abort | listing refreshes | name with `/` or `..` silently ignored (code checks); other invalid → guard message |
  | Create ei-home | "create ei-home" | Create ei-home + 5 system subfolders (brain/canopy/library/traces/trash) | `initHome` native | none (idempotent-ish UNKNOWN) | folder appears (`CAP-files-home` shows it) | if root unwritable → error strip |
  | Refresh | "refresh" | Reload listing | `list` native | none | list updates | root gone → error + choose path |
  | Trash toggle | "trash" | Show/hide trash view | files.ts:273 | none | trash card above list | files_trash.md |

- **States:** First-run: no root → choose-folder card. Empty folder:
  header + empty list (no explicit empty message — code-proven gap).
  Loading: `busy` disables action row; listing replaced while fetching
  (walk: brief blank page possible). Populated: as layout. Error:
  `files-error` strip with cause; recovery = refresh / re-pick. Offline:
  fully usable (local). Permission denied: picker/error paths above.
  Busy: transfer card (files_dest_conflict_sheets.md). Success: transfer
  summary strip.
- **Rules/edge:** Paths are workspace-relative; `..`, absolute, backslash,
  NUL, %-encoded traversal rejected client-side *and* natively
  (`src/workspace/native.ts:105-118`). ei's own data goes under `ei-home`
  even in a broad root. Deletes go to trash (recoverable), purge is final.
- **Known problems:** "···" is a ~small target beside the row (old audit);
  new-folder uses a raw browser `window.prompt` (no styling, no validation feedback — worst surface in Files; rename does not exist in the row menu at all);
  preview at page bottom can be off-screen after tapping a top row;
  refresh blank-flash noted in walk; entry point to `choose folder` after
  ack is only via warning card gone → chips.
- **Planned changes:** File-manager completeness (search, sort, multi-select)
  — CANDIDATE/none sourced; `REPORT_UI_UX.md` file-area items.



===== 02_SCREENS/files_dest_conflict_sheets.md =====

# Screen: Files — destination sheet, conflict sheet, confirm sheet, transfer card

- **Name / route / entry / exit:** Three sibling modal sheets + a progress
  card (`dest-sheet`, `conflict-sheet`, `confirm-sheet`, `transfer-active`).
  Entry: row menu copy/move (dest), name clash (conflict), trash/purge/
  overwrite-needing actions (confirm). Exit: action buttons or cancel/back.
- **Purpose / job:** "Into which folder — and are you sure, given it exists?"
- **Status:** REAL. Proof: `files.ts:191-238` (dest/conflict/confirm
  renders), `:123-147` (transfer card); G3 seeded captures in repo history
  (`scripts/checks/g3-seeded-*.js`) for dest sheet.
- **Layout today (top→bottom):** Dest: title "move/copy <name> to…"
  (mode word from sheet.mode), breadcrumb crumbs, folder rows (tap to
  descend), **move here / copy here** primary, **cancel**. Conflict:
  "already there" style copy (05_MESSAGES), **overwrite it** [],
  **cancel**. Confirm: plain sentence + danger **confirm** button (dynamic
  `data-action`) + **cancel**. Transfer card (in-page, not sheet): percent
  bar + state text + pause/resume/cancel while running.
- **Content/data:** Destination folder listing (dirs only in dest);
  progress percent integer; state words copying/paused/resumed/conflict/
  done/cancelled/failed (native `CopyState`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Dest crumb/folder | folder name | Descend destination | `data-dest-nav/dir` | none | list + crumbs update | stale → error |
  | Move/copy here | "move here"/"copy here" | Start transfer to this folder | native `copy(move)` + progress listener | conflict sheet if clash | transfer card % | cancel mid-copy → partial dest state shown cancelled |
  | Overwrite it | "overwrite it" | Replace existing destination | native copy overwrite=true | this tap *is* the confirm after conflict prompt | transfer proceeds | failure → failed state + message |
  | Cancel (conflict) | "cancel" | Abort transfer, keep both | sheet close | — | back to list | — |
  | Confirm | "confirm" (danger) | Execute pending destructive action (trash/purge/overwrite paths) | dynamic action files.ts:235 | this is the confirm | result/summary strip | backdrop does **not** dismiss a destructive confirm |
  | Cancel (confirm/dest) | "cancel" | Abort | sheet close | — | sheet closes | — |
  | Pause/Resume | (transfer card) | Pause/resume native copy | `cancelCopy`/pause state files.ts transfer handlers | none | state text + % freeze | pause unavailable → failed |
  | Cancel copy | "cancel" | Abort copy | `cancelCopy()` files.ts:142 | none | "cancelled" state | — |

- **States:** Empty dest (no subfolders): itself + here/cancel. Loading:
  dest list fetch. Error: transfer `failed` + summary/error strip with
  cause. Busy: transfer card with live %. Success: summary strip
  (`transfer-summary`). Offline: n/a local. Permission: native error text.
- **Rules/edge:** Destructive confirms: backdrop tap ignored, Escape/back
  *cancel only* (never confirm) — sheet.ts contract + G4 device proof.
  Overwrite is the only in-flow data-loss path besides purge.
- **Known problems:** Conflict card copy generated dynamically (tone varies
  by path — see 05_MESSAGES); progress percent can sit at 0 for small
  files (feels stuck); new-folder bypasses sheets entirely via `window.prompt` (files.ts:459) — inconsistent with the sheet system; there is no rename action anywhere in Files.
- **Planned changes:** None sourced; transfer UX in `REPORT_UI_UX.md`.



===== 02_SCREENS/files_preview.md =====

# Screen: Files — preview card (panel)

- **Name / route / entry / exit:** Panel at bottom of Files tab
  (`data-testid=file-preview`). Entry: tap a file row. Exit: tap another
  file, or navigate away (panel is kept in page state while on Files).
- **Purpose / job:** "Read this file's text without leaving the list."
- **When/how used:** Quick check of a small text file, one-handed; often
  while scanning a long list (panel below fold is a problem — Known).
- **Status:** REAL. Proof: files.ts preview render (~281) + `readText`;
  device walk: tapped first file, preview showed its text.
- **Layout today:** Card headed "PREVIEW" + file name, body = file text
  (plain, no wrapping controls). No close button in code (walk found none).
- **Content/data:** Text content read via native `readText`; large/binary
  handling: UNKNOWN cap from UI code (native may error → preview shows
  error state). Sample: a 16-byte verification note.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | (tap other row) | file name | Replace preview with that file | `openFile` | none | preview swaps | unreadable → error in card |

  No other controls. There is deliberately no edit button (Files never
  edits in place; Spark writes are the edit path).
- **States:** Empty: absent. Loading: card appears once read resolves.
  Error: message in card (cause text from native). Offline: fine (local).
  Success: text shown.
- **Rules/edge:** Read-only. Path already guard-checked on list load.
- **Known problems:** Panel renders below the list (off-screen for top
  rows); no close/scroll-into-view; no truncation notice visible in walk.
- **Planned changes:** None sourced.



===== 02_SCREENS/files_row_menu.md =====

# Screen: Files — row actions sheet

- **Name / route / entry / exit:** Modal sheet (`data-testid=row-menu-wrap`
  / `row-menu`). Entry: row **···** button. Exit: **cancel**, backdrop tap,
  Escape, or system back (sheet primitive `src/core/sheet.ts`).
- **Purpose / job:** "Copy, move, or trash *this* item — deliberately."
- **When/how used:** Occasional, deliberate; two hands for confirms.
- **Status:** REAL. Proof: `files.ts:177-183` render + sheet primitive;
  walk opened menu state testid (`files-rowmenu` snapshot was too early —
  code-proven; G4 interaction checks cover sheet behaviour).
- **Layout today:** Bottom sheet: title = item name, buttons **copy**,
  **move**, **move to trash**, **cancel** ghost. Copy/move continue to
  destination sheet; trash continues to confirm sheet.
- **Content/data:** Target path passed (`data-menu=<path>`, dir flag).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Copy | "copy" | Open destination sheet in copy mode | files.ts:180 | dest sheet + possible conflict | sheet swaps | consent/root errors → status |
  | Move | "move" | Same, move mode | files.ts:181 | dest sheet + conflict | sheet swaps | cross-folder move uses copy+delete native |
  | Move to trash | "move to trash" | Open confirm sheet | files.ts:182 | confirm sheet (files_dest_conflict_sheets.md) | sheet swaps | trash unavailable → error |
  | Cancel | "cancel" | Close, no change | sheet close | — | sheet closes, focus back to ··· | — |

- **States:** Populated only. Busy transfer: menu still opens? UNKNOWN
  (transfer card separate). Error/offline: n/a (local native calls).
- **Rules/edge:** Sheet traps focus, locks scroll, Escape/back cancel —
  never confirms (sheet.ts contract, G4-proven). Destructive confirm
  inside keeps sheet open under backdrop (see confirm sheet).
- **Known problems:** Menu button glyph "···" unexplained for first-timers;
  three similar verbs (copy/move/move to trash) without icons/examples.
- **Planned changes:** None sourced.



===== 02_SCREENS/files_trash.md =====

# Screen: Files — trash view (panel)

- **Name / route / entry / exit:** Panel above file list
  (`data-testid=trash-view`, `trash-list`). Entry: **trash** button on
  Files. Exit: **close trash**.
- **Purpose / job:** "Undo a deletion, or finish it for good."
- **When/how used:** Rare, deliberate.
- **Status:** REAL. Proof: `files.ts:149-175`; device walk: trash toggled,
  1 seeded item listed with restore/purge/close.
- **Layout today:** Card "TRASH" + count chip; per item row: name
  (truncated), meta "unknown origin · <size>", **restore**, **purge**
  buttons; **close trash** bottom. Empty trash: card with empty message
  (code render branch).
- **Content/data:** Trash entries from native trash store: id, name, kind
  file/directory, bytes, originalPath, trashedAt, indexed flag
  (`src/workspace/native.ts` TrashEntry). Shown meta in walk: sample
  `1797234330564-ei-tra… · unknown origin · 9 B` (proof file — invented
  stand-in in atlas prose; screenshot of root trash not published).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Restore | "restore" | Put item back at original path (or chosen `to`) | native `restore` | none needed (reversible to trash again) | row leaves trash; listing refreshes | origin folder gone → error text |
  | Purge | "purge" | Permanently delete | confirm-sheet path → native `purge(confirm:true)` | **confirm sheet required** | row disappears | irreducible — no undo |
  | Close trash | "close trash" | Hide panel | files.ts:170 | none | panel hides | — |

- **States:** Empty: honest empty card. Loading: busy disables Files
  actions. Error: strip. Success: summary. Offline: fine.
- **Rules/edge:** Purge passes `confirm:true` only after the sheet confirm
  (native guard). Trash lives inside chosen root.
- **Known problems:** "unknown origin" for items trashed before origin
  tracking (walk-proven) — restore destination then ambiguous; truncated
  names hard to identify.
- **Planned changes:** None sourced.



===== 02_SCREENS/library.md =====

# Screen: Library (list)

- **Name / route / entry / exit:** Library tab, `#/library`. Entry: dock
  **library**, OS share-to-ei, Spark citation chip. Exit: dock tabs; card
  tap → item detail panel on same page; **Ask agent with these** → Spark.
- **Purpose / job:** "Everything I saved is here, searchable, and usable
  as context for questions."
- **When/how used:** Daily saves (share) and later reading/asking;
  one-handed scroll; selection actions at bottom bar.
- **Status:** REAL. Proof: `src/ui/library.ts`; device walk (list with
  seeded items, folders, search/settings/composer all opened);
  `CAP-library-list`. Fetch engine REAL with honest failure classes.
- **Layout today (top→bottom):** Icon row right: search ⌕, settings ⚙ →
  [search field if open] → [notice strip] → folder chips row (All, folders…,
  **+**) → selection bar if any selected → groups Today/Yesterday/Earlier:
  cards (letter tile, domain·time, title, take quote, tier chip, status
  dot, **select/move/delete**) → detail panel if an item is open →
  collapsed composer pill at bottom ("Paste a link or share to ei") which
  expands in place (library_composer.md). Settings panel replaces content
  when open (library_settings.md).
- **Content/data:** Sample card: `E · example.com · 14:55`, title
  "example.com" (fetched title else domain — never the take), take in
  italic quote, tier "NO RATING YET", green dot. Limits: page body cap
  2 MB native; excerpt stored truncated (pipeline); folders unlimited in
  UI code.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Card tap | card body | Open detail panel | `data-lib-card` → state.openId | none | detail card appears below list | detail: library_item_detail.md |
  | Select | "select"/"✓" | Toggle in selection set | library.ts selection | toggle | selbar "N selected" + Ask button | — |
  | Move (card) | "move" | Open move sheet for that item | library_move_sheet.md | none | sheet | — |
  | Delete (card) | "delete" | Delete item immediately | `library().deleteItem` | **no confirm** — undo snack instead | undo strip offers Undo | offline fine |
  | Folder chip | All / folder name | Filter list | `data-lib-folder` | none | list refilters, chip active | empty → empty note |
  | + chip | "+" (aria new folder) | OS prompt `window.prompt('folder name')` (library.ts:558) → create folder | `addFolder` | prompt Cancel = abort | "folder <name> added" notice | refused → reason in notice |
  | Search ⌕ | icon | Toggle search field | library_search.md | none | field slides in | — |
  | Settings ⚙ | icon | Toggle settings panel | library_settings.md | none | panel replaces list | — |
  | Ask agent with these | "Ask agent with these" | Jump to Spark with selection attached | `setAskWithSelection` library.ts:205 | none | Spark composer shows chips | Spark mount consumes it |
  | Selbar move/delete/clear | move/delete/clear | Bulk ops on selection | move sheet / delete+undo | delete: undo snack | count updates | — |
  | Undo (snack) | "Undo" | Restore just-deleted item | `data-lib-undo` library.ts:316-318 | — | item returns | after snack dismissed: gone |
  | Composer pill | "Paste a link or share to ei" | Expand composer | library_composer.md | none | form opens | — |

- **States:** First-run/empty: "No links here yet…" note naming the folder
  it will save into. Loading: fetch status dots (hollow=waiting, filled=
  indexed; labels "waiting to fetch/fetching/indexed/metadata only/
  private/failed/retry scheduled/TLS chain untrusted"). Populated: cards.
  Error: per-item failed notes + detail recovery (J13). Offline: saves
  queue as pending; fetch retries scheduled. Permission: none needed.
  Busy: drain of scheduled fetches in background. Success: dot + title.
- **Rules/edge:** Dedupes by canonical URL (re-add merges, may show
  "retry scheduled"). Private/credential-looking links never fetched.
  Metadata-only mode stores no page text. Title is never derived from the
  owner's take (honesty rule in code).
- **Known problems:** Card-op buttons (select/move/delete) duplicate
  whole functions of selbar; panel state (settings/search/composer)
  persists across tab switches (captures caught this); delete has no
  confirm (undo window only); tier "NO RATING YET" on every new item is
  noise; failed-fetch reason hidden until detail opened.
- **Planned changes:** Tier-first browsing, reader view — CANDIDATE
  (06_FEATURES); spec `docs/ei/design/specs/` library items.



===== 02_SCREENS/library_composer.md =====

# Screen: Library — add-link composer (panel)

- **Name / route / entry / exit:** Panel at bottom of Library
  (`library-composer-open`). Entry: collapsed pill **Paste a link or share
  to ei**. Exit: **save** (collapses) or **cancel**.
- **Purpose / job:** "Save a link by pasting it."
- **Status:** REAL. Proof: `library.ts:299-310`; walk opened composer.
- **Layout today:** Optional clipboard-suggestion chip ("Save <domain>?")
  if clipboard holds a URL → URL input (placeholder `https://…`, url
  keyboard) → **save** primary, **cancel**.
- **Content/data:** Pasted text; canonicalised/deduped server-side-style in
  `library/canonical.ts` (credentials redacted, fragment dropped).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Clipboard chip | "Save <domain>?" | Fill+save clipboard URL | `data-lib-clipboard-save` | none (undo snack after) | item appears, undo offered | not a link → refused message |
  | URL input | `https://…` | Link text | `saveLink` | — | typed value kept on error? UNKNOWN | bad URL → notice, item not created |
  | Save | "save" | Create item in last-used folder; start fetch | `saveLink`+`fetchItem` schedule | undo snack | card appears top, dot pending | duplicate → merges into existing |
  | Cancel | "cancel" | Collapse, discard draft? (draft kept in state.composerUrl — code) | `data-lib-composer-close` | — | pill returns | draft may reappear next open (Known) |

- **States:** First-run: empty library copy elsewhere. Loading: fetch dot.
  Error: notice strip with reason. Offline: saved pending, retry scheduled.
  Success: undo snack "Undo".
- **Rules/edge:** Last-used folder is the default destination (named in
  empty-state copy). Private-looking URLs stored as private, never fetched.
- **Known problems:** Draft URL persists across cancels/reopens (state);
  no folder picker in composer (must move afterwards).
- **Planned changes:** None sourced.



===== 02_SCREENS/library_item_detail.md =====

# Screen: Library — item detail (panel)

- **Name / route / entry / exit:** Panel inside Library page below list
  (`data-testid=library-item-detail`). Entry: card tap, or Spark citation
  chip (jumps to Library + opens). Exit: **close** chip.
- **Purpose / job:** "Read what was saved and fix a failed save."
- **Status:** REAL. Proof: `library.ts:226-259`; `CAP-library-detail`.
- **Layout today:** Card: header "`lib-0001` · tier" + **close**; title
  (h2); mono line "domain · status"; excerpt paragraph if fetched; take
  blockquote if present. Variants: private → explanatory note, no excerpt;
  TLS-failed → mono "TLS chain untrusted (server-side)" + note + actions.
  Missing item → red strip "That item is no longer in the library (lib-…)".
- **Content/data:** Fetched excerpt (truncated by pipeline), owner take,
  tier label (Primary/Established/Social/Unrated → display text).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Close | "close" | Close panel | `data-lib-open-close` | none | panel hides | — |
  | Retry | "Retry" (TLS-failed only) | Refetch page | `fetchItem` via `data-lib-retry` | none | status cycles | fails again → same panel |
  | Save as metadata only | "save as metadata only" (failed only) | Keep link+take, drop fetch | `data-lib-mark-metadata` | none | status → metadata only | excluded from search henceforth (noted in item) |

- **States:** Populated indexed/private/failed variants above. Loading:
  status "fetching/waiting". Error: missing-item strip. Offline: status
  stays pending/retry scheduled. Permission: n/a. Success: excerpt shown.
- **Rules/edge:** Private items: text *never* fetched (login-wall/credential
  heuristic) — panel says so. TLS failure keeps link+take, discards text.
- **Known problems:** Non-TLS failures (over-cap, timeout) show generic
  detail with no Retry button (only TLS variant has actions — code asymmetry);
  excerpt plain text only, no source link button visible in panel.
- **Planned changes:** Reader/detail redesign CANDIDATE.



===== 02_SCREENS/library_move_sheet.md =====

# Screen: Library — move-to-folder sheet

- **Name / route / entry / exit:** Modal sheet (`library-move-sheet`).
  Entry: card **move**, or selbar **move**. Exit: folder button, **cancel**,
  backdrop/Escape/back.
- **Purpose / job:** "Put this item(s) in that folder."
- **Status:** REAL. Proof: `library.ts:214-222`.
- **Layout today:** Bottom sheet titled "move to folder"; one button per
  folder (name only); **cancel** ghost.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Folder button | folder name | Move item(s) there, close sheet | `data-lib-move-to` → `moveItem(s)` | none (move again to undo) | card leaves current filter | folder deleted → sheet stale UNKNOWN |
  | Cancel | "cancel" | Abort | sheet close | — | sheet closes | — |

- **States:** Single folder (General only) still lists General. Error: n/a.
- **Known problems:** No "current folder" marker; bulk-move uses same sheet
  (title doesn't say how many). Sheet-primitive behaviour (focus trap etc.)
  per 03_COMPONENTS.
- **Planned changes:** None sourced.



===== 02_SCREENS/library_search.md =====

# Screen: Library — search field (inline panel)

- **Name / route / entry / exit:** Inline field under Library icon row
  (`data-testid=library-search`). Entry: ⌕ icon toggle. Exit: toggle again.
- **Purpose / job:** "Find a saved page by words in it or my take."
- **Status:** REAL. Proof: `library.ts:328-332`; walk opened search.
- **Layout/content:** Full-width search input, placeholder "search the
  library"; typing filters list live (local text search over title/take/
  excerpt — `filteredItems`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Search input | "search the library" | Live-filter cards | `state.search` | none | list narrows; empty filter → empty note | no semantic search (literal) |
  | ⌕ toggle | magnifier icon | Show/hide field | `data-lib-search-toggle` | none | field appears | query kept when hidden (state) |

- **States:** Empty query = full list. No-results: generic empty note
  (does not say "no matches"). Offline: fine.
- **Known problems:** No result count, no clear button; hidden query still
  filters (confusing after toggle-off in walk captures).
- **Planned changes:** None sourced.



===== 02_SCREENS/library_settings.md =====

# Screen: Library — settings panel

- **Name / route / entry / exit:** Panel replacing list in Library page
  (`data-testid=library-settings`). Entry: ⚙ icon. Exit: **back to
  library** (and toggle ⚙ again). Panel state persists across tab visits.
- **Purpose / job:** "Control fetching, source trust tiers, and backup."
- **Status:** REAL. Proof: `library.ts:261-295`; `CAP-library-settings`.
- **Layout today:** "LIBRARY SETTINGS" → metadata-only checkbox + label →
  "DOMAIN TIERS" rows (domain + tier `<select>` per known domain) →
  add-tier row (domain input `example.org` placeholder, tier select,
  **set**) → "SNAPSHOT" **export snapshot**, **import latest** → note text
  → **back to library**.
- **Content/data:** Tier map default (sample shown on device):
  arxiv.org Primary, github.com Established, twitter.com Social,
  wikipedia.org Established, x.com Social + owner rows. Snapshot note:
  "hash-chained JSONL in ei-home/library. A tampered line is quarantined…"
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Metadata-only checkbox | checkbox+label | Toggle no-fetch mode for new saves | `setMetadataOnly` | none | persists; notice | existing items unchanged |
  | Tier select (per domain) | Primary/Established/Social/Unrated dropdown | Re-rate that domain | `setTier` | none | cards re-label | — |
  | Add tier row | domain input + tier select + "set" | Rate a new domain | `data-lib-tier-add` | none | row appears in map | empty domain → refused/ignored UNKNOWN message |
  | Export snapshot | "export snapshot" | Write hash-chained JSONL snapshot file | `exportLibrarySnapshot`→ei-home/library | none | notice "exported N item(s) to …" | write fail → "export failed: …" |
  | Import latest | "import latest" | Import newest snapshot, quarantining bad lines | `importLibrarySnapshot` | **replaces library state** (no confirm in code) | notice with counts/quarantine | refused → keeps current, shows reason |
  | Back to library | "back to library" | Close panel | toggle off | — | list returns | — |

- **States:** Populated as above. Empty tier map: only add-row. Error:
  notice strips. Offline: tiers local; snapshot local. Busy: brief.
- **Rules/edge:** Import replaces state wholesale (designer: add confirm);
  tiers affect labelling/search weighting only, EXACT semantics in
  `library/tools.ts` (see 04_DATA).
- **Known problems:** Long domain-tier list dominates panel (walk shot);
  jargon "quarantined/hash-chained"; import destructive without confirm.
- **Planned changes:** None sourced.



===== 02_SCREENS/library_share_sheet.md =====

# Screen: Library — share-intake preview sheet + saved snack

- **Name / route / entry / exit:** Modal sheet (`share-sheet`) when ei is
  opened via Android Share into ei; followed by a snack (`share-snack`).
  Entry: other app Share → ei. Exit: **Done**, snack auto-dismiss/**Undo**.
- **Purpose / job:** "Confirm this shared link (and my take) into the library."
- **Status:** REAL (device-proven E4a in repo evidence; not re-shot in
  atlas walk because it needs an OS share intent — code-proven here,
  `library.ts:378-400`, intake `initLibraryIntake` at `main.ts:74`).
- **Layout today:** Sheet: "SAVED FROM SHARE" style header (code text in
  05_MESSAGES), preview row domain+URL (`share-preview`), optional-take
  input (`share-take`, placeholder "optional take"), **Done** primary,
  **Undo**. After save: snack card with **Undo** chip.
- **Content/data:** Shared text/URL canonicalised; take preset from intake
  if provided. Sample: domain `example.com`, take "proof take one".
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Take input | "optional take" | Owner's one-line note | stored on item | edit before Done | — | — |
  | Done | "Done" | Keep item (already saved at intake in code flow) | `data-share-done` | Undo available in snack | snack + library list | bad link → refused at intake, sheet may not open UNKNOWN |
  | Undo | "Undo" | Delete just-saved item | `data-share-undo`, `deleteItem` | — | snack dismisses | — |

- **States:** Loading: fetch dot after save. Error: intake refusal message
  (05_MESSAGES). Offline: saved pending. Success: snack.
- **Rules/edge:** Shares land in last-used folder. Duplicates merge.
- **Known problems:** Two-step (sheet + snack) verbs Done/Undo unexplained;
  take field labelled with jargon "take" (defined in Glossary).
- **Planned changes:** None sourced.



===== 02_SCREENS/provider_add.md =====

# Screen: Settings — Add provider form

- **Name / route / entry / exit:** Settings sheet view. Entry: **add
  provider** (list) or Spark hint. Exit: **back** to list; **save and
  validate** creates the provider (stays in sheet, notice shown).
- **Purpose / job:** "Register a new AI provider and prove its key works."
- **Status:** REAL (presets + custom OpenAI-compatible). Proof:
  `settings.ts:146-175` (renderAdd form — note same function name as
  detail render in other files; form fields `ei-kind`, name, base URL,
  `ei-key`); device walk opened form and switched kind to custom.
  `CAP-settings-add`.
- **Layout today (top→bottom):** "ADD PROVIDER" kicker → kind select
  (OpenAI / Anthropic / Gemini / OpenRouter / OpenAI-compatible) → name
  input (prefilled from kind, e.g. `OpenAI`) → base URL input (prefilled
  from preset registry `registry.ts`, e.g. sample `https://api.openai.com/v1`)
  → API key password input (placeholder "paste the key from your
  provider") → note "The key is encrypted with a Keystore-held AES key.
  Validation spends no tokens: it reads the model list with one GET." →
  **save and validate** (primary, disabled while busy), **back**.
- **Content/data:** Kind determines preset base URL + dialect
  (`registry.ts` PROV presets). Name/base URL editable (custom path).
  Key never read back.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Kind select | dropdown | Pick preset/custom; refills name+URL defaults | `ei-kind` change → registry defaults | none | fields repopulate | Anthropic-compatible custom: absent (PLANNED) |
  | Name input | text | Display name for provider | store record | — | — | empty → kind name fallback UNKNOWN |
  | Base URL input | text | Endpoint override | `validateProvider` uses it | — | — | bad URL → classified refusal at validate; release build refuses non-https/local by design (spec) |
  | Key input | password | Secret to store+test | `saveKey` native (Keystore) | typed once, never shown again | after save: "saved ····last4" in detail | empty key → validation refused before send |
  | Save and validate | "save and validate" | Save key natively, then GET model list to classify | `saveAndValidate` → `validateProvider` | saving is immediate (delete in detail to undo) | verdict/notice text (05_MESSAGES) | bad key → "key rejected…" classified; unreachable → "could not reach…" ; owner may still keep provider (use-anyway path in detail validate) |
  | Back | "back" | Return to list (unsaved key discarded) | `data-view=list` | — | list view | typed key lost silently |

- **States:** First-run: empty key. Loading: button disabled, sheet header
  "working…". Error: verdict strip with specific cause. Offline: validate
  classified unreachable. Success: provider in list, default model may be
  set from detail. Permission: n/a.
- **Rules/edge:** One GET for validation (documented on screen). Keys are
  handed straight to native store; JS keeps only keyRef+last4.
- **Known problems:** Dense single form (kind+name+URL+key at once, no
  guidance wizard — req 4 "guided flow" unmet); switching kind after typing
  overwrites name/URL without warning (UNKNOWN from walk — code refills
  defaults on kind change; designer must confirm); no paste-URL auto-detect;
  no "show endpoint that will be called" preview.
- **Planned changes:** Catalogue-preset picker, guided add, import/export
  config — PLANNED (`PROVIDER_SYSTEM_SPEC.md`, 06_FEATURES).



===== 02_SCREENS/provider_detail.md =====

# Screen: Settings — Provider detail

- **Name / route / entry / exit:** Settings sheet view. Entry: provider row
  tap on list. Exit: **back** to list; **delete** → confirm sub-view.
- **Purpose / job:** "Is this provider's key good, which model runs, and
  what can it do?"
- **Status:** REAL. Proof: `settings.ts:177-210` renderDetail + wire;
  walk opened detail (`key-status`, `default-model`, `validate-result`,
  `no-mic`, `models-empty` testids present); `CAP-provider-detail`.
- **Layout today (top→bottom):** Provider name + kind → key/model/endpoint
  KV rows → verdict strip if any → **validate**, **refresh models**,
  danger **delete**, **back** → capability chips + mic chip → model search
  field → "N of M models · fetched Xm ago / not fetched yet" → model list
  (● = default) or empty note.
- **Content/data:** Key status `saved ····wxyz`/`no key saved`; endpoint
  base URL; model list from provider (cached 30 min, max 200 rendered,
  filter by name). Mic chip disabled when provider claims STT ("adapters
  land later" — honest stub), else "no speech-to-text".
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Validate | "validate" | Re-check stored key with one GET | `runValidation`→`validateProvider` | none | verdict strip (valid/bad-key/unreachable…) | classified text; can keep provider anyway |
  | Refresh models | "refresh models" | Fetch model list now | `fetchModels(force)` native httpGet | none | age text + list | failure → verdict; old cache kept UNKNOWN |
  | Model row | model label + id | Set as default model | `pickModel` | none | ● moves; header chip updates | no key/no models → empty note guides to validate |
  | Model search | "find a model" (placeholder "filter by name") | Filter list locally | `state.search` | none | count line updates | — |
  | Delete | "delete" danger | Open confirm sub-view | `data-delete` | delete-for-good confirm inside | confirm view | backdrop/Escape cancels confirm |
  | Delete for good | "delete for good" | Destroy key, clear cache+record | `deleteProvider` | irreversible | back to list + notice | — |
  | Cancel (confirm) | "cancel" | Back to detail | `data-open` | — | detail returns | — |
  | Back | "back" | Return to list | `data-view=list` | — | list | — |

- **States:** First-run (new provider): "No model list yet…" + "none picked".
  Loading: buttons disabled while busy. Error: verdict strip. Offline:
  validate unreachable-classified. Success: valid verdict + model ●.
- **Rules/edge:** Mic button is disabled-but-visible when the catalogue/
  API claims speech capability — labelled honest stub, not functional.
  Capability chips carry source in `title` ("source: api/registry/user/
  unknown").
- **Known problems:** Two fetch verbs (validate vs refresh) unexplained;
  200-row cap silent; warn-text for "models differ from catalogue" exists
  in spec (catalogueWarnings) but rendering UNKNOWN in current detail —
  check code: catalogue hookup absent in settings.ts (PLANNED picker).
- **Planned changes:** Catalogue-backed picker + capability editor —
  PLANNED (V4 catalogue pending UI, `catalogue.ts:11-14`).



===== 02_SCREENS/settings_providers_list.md =====

# Screen: Settings sheet — Providers list (+ Theme, About)

- **Name / route / entry / exit:** Settings sheet, Providers view (default).
  Entry: header gear / model chip / Spark hint button. Exit: **close**,
  backdrop, Escape, back. Views inside: add provider, provider detail,
  brain (separate files).
- **Purpose / job:** "Which AI providers do I have, which is active, and
  what does this app say about itself?"
- **When/how used:** Setup visits + occasional switches; two-handed,
  at a desk usually (key pasting).
- **Status:** REAL. Proof: `src/ui/settings.ts:99-143`; device walk
  (list, swatches, About, add/brain/close all tapped); `CAP-settings-list`.
- **Layout today (top→bottom):** Sheet header → Providers count → notice
  strip → provider rows *or* empty note → Theme swatches (5 circles) →
  About-ei note (incl. build stamp line) → actions **add provider**
  (primary), **brain**, **close** → twin-only footnote in test builds.
  The Settings sheet itself (shared by all four files in this group):
bottom sheet over a dimmed backdrop; header "settings" + "working…" while
busy. Backdrop tap, Escape, system back, or **close** dismiss it (sheet
primitive `src/core/sheet.ts`; G4 device-proven). Destructive sub-confirms
(provider delete, brain delete) block backdrop dismissal; Escape/back
*cancel* them. Focus is trapped inside and restored to the gear on close;
page scroll locks while open. `CAP-settings-list` shows it over Build.
- **Content/data:** Provider row: name; meta "`kind` · saved ····wxyz /
  no key · model name / no model picked"; capability chips text/image/stt
  each with "· unknown" when source is unknown (sample row from walk:
  `fake-miderr custom · no key · fake-1` + three unknown chips — test
  fixture). Theme ids: nightshift, alabaster, obsidian, coastal, midnight.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Provider row | name block | Open detail | `data-open` settings.ts:283 | none | detail view loads key-info + cached models | deleted provider → falls back to list |
  | Use | "use" chip | Make provider active | `setActiveProviderId` | none | chip swaps to "active"; header model chip updates | no model picked → Spark still first-run-ish UNKNOWN |
  | Active chip | "active" | (display) | — | — | — | — |
  | Theme swatch | colour circle (aria = theme name) | Apply theme instantly, persist | `setTheme/currentTheme` prefs.ts:25-55 | none | whole app restyles | storage unavailable → session-only theme |
  | Add provider | "add provider" | Open add form | `data-view=add` | — | form view | provider_add.md |
  | Brain | "brain" | Open Brain inspector view | `data-view=brain` | — | brain_inspector.md | — |
  | Close | "close" | Dismiss sheet | `closeSettings` | — | sheet closes, focus to gear | — |

- **States:** First-run: "No providers yet…" note + add/brain/close.
  Loading: "working…" in sheet header during validate/fetch/delete.
  Populated: rows. Error: notice strip (`settings-notice`). Offline:
  list fine; validate/fetch fail with classified verdicts. Permission:
  n/a. Success: notice text.
- **Rules/edge:** Keys never shown — only "saved ····last4" from key-info.
  Capability chips reflect sourced knowledge (`modelCapabilities`);
  unknown is explicit, never hidden. **No budget-cap control exists here**
  despite Spark's message claiming one (grep: no `budget` in settings.ts
  except capability badges) — see spark.md Known problems.
- **Known problems:** Theme swatches render as identical teal circles in
  the dark theme screenshot (colours not distinguishable); About paragraph
  is dense/small print; build stamp exposed to user (sample value in
  screenshot is a test build id — never publish real/device values);
  advanced-visibility toggle has a handler (`settings.ts:266`) but **no
  rendered button anywhere** (verified walk + grep).
- **Planned changes:** Provider catalogue UI, budgets UI, catalogue
  warnings — PLANNED (`docs/ei/design/specs/PROVIDER_SYSTEM_SPEC.md`).



===== 02_SCREENS/shell_chrome.md =====

# Screen: App chrome — header, dock, build stamp (on every tab)

- **Name / route / entry / exit:** Header + bottom dock. Routes `#/files`,
  `#/spark` (default), `#/library`, `#/build` (`src/main.ts:21-25`,
  `src/ui/shell.ts:4-11`). Entry: app start. Exit: dock tap navigates;
  settings gear opens the Settings sheet (see settings files).
- **Purpose / job:** "Where am I, what model will run, and how do I move
  around with one thumb?"
- **When/how used:** Every screen, hundreds of times a day; dock is the
  one-handed primary reach zone (bottom centre = Spark).
- **Status:** REAL. Proof: `shell.ts:21-51`, `main.ts:31-53`; device walk:
  all four tabs clicked, hash + active class changed each time;
  `CAP-spark-empty`, `CAP-library-list`.
- **Layout today (top to bottom):** Sticky header (wordmark left; model
  chip + "providers: N" chip centre-right, both hidden until relevant;
  gear/settings icon right, 48dp-class). Main column (max 720px centred).
  Fixed bottom dock, 4 equal items: files, spark (raised accent disc,
  centre-left-of-centre group), library, build — icons + lowercase labels
  (TODO-like tiny labels; `app.css:207-255`).
- **Content/data:** Model chip = active provider's default model name
  (e.g. sample `gpt-4o-mini`) or hidden; providers chip = count/state
  (`is-ok` when ≥1). Build stamp (screen bottom, mono 11px): version ·
  short git hash · build date · app id — *never copy to a designer
  deliverable with real values*.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Model chip | model name or hidden | Opens Settings | `openSettings()` `main.ts:50` | none | sheet opens | no provider → chip hidden, gear still works |
  | Providers chip | "providers: none/N" | (display; hidden unless advanced — see Known) | `updateProviderChip` `settings.ts:485` | none | — | hidden flag unreachable (no toggle) |
  | Settings gear | ⚙ icon (aria "settings") | Opens Settings sheet | `[data-open-settings]` `main.ts:47-49` | none | sheet slides up | — |
  | Dock items ×4 | files/spark/library/build | Navigate (hash route change) | `main.ts:38-43` | none; unsaved composer text in Spark is kept only in-memory | active colour; `aria-current` | unknown hash → spark (default) |

- **States:** First-run: chips hidden, gear only. Empty/loading/populated:
  per tab. Error: none at chrome level. Offline: no indicator (per-tab).
  Permission denied: n/a. Busy: dock stays tappable even mid-run.
  Success: n/a.
- **Rules/edge:** Dock always visible above content (content padded by
  dock height + safe-area, `app.css`). Spark disc is permanently accent
  (sanctioned circular icon, D-043/CONTROLS) — active-tab colour for Spark
  therefore cannot differ from inactive (accessibility smell, below).
- **Known problems:** (1) Providers chip + model chip visibility tied to
  an "advanced" flag with **no rendered toggle** (`settings.ts:266` handler,
  zero matching elements) — chip states are effectively frozen. (2) Active
  dock tab relies on faint→fg colour only; for Spark indistinguishable
  visually. (3) Header title text exists in code but renders empty
  (`shell.ts:41` `_title` unused) — screen name comes only from dock/my-page.
- **Planned changes:** Header/dock redesign is the designer's brief
  (`docs/design/REPORT_UI_UX.md`); dock rules in 07_DESIGN_CONSTRAINTS.



===== 02_SCREENS/spark.md =====

# Screen: Spark (ask / debug / build)

- **Name / route / entry / exit:** Spark, `#/spark` (default landing route,
  `src/main.ts:24`). Entry: app start, dock **spark**, citation tap comes
  *from* Library *to* Spark per selection hand-off. Exit: dock tabs;
  citation chip → Library detail.
- **Purpose / job:** "Ask ei something, or get ei to do a small task whose
  changes I approve piece by piece."
- **When/how used:** Daily, many times; one-handed typing in composer;
  approvals need reading (two hands/close look) — design for glanceable
  approve points at thumb reach.
- **Status:** REAL (ask/build/debug with a real provider; mock demo only in
  twin). Proof: `src/ui/spark.ts` whole file; device walk (mock run shown,
  dedicated seeded run `CAP-spark-done`); `src/agent/runloop.ts`.
- **Layout today (top to bottom):** Mode segmented control (ask/debug/build)
  → mode description line → [no-provider hint card if none] → composer card
  (Attach chip, scope/attachment chips, 3-row textarea, big **run** button
  bottom-right) → [advanced chips row if enabled — unreachable today] →
  run error strip → status line → assistant messages → plan card → write
  cards → Definition-of-done card. `CAP-spark-empty`, `CAP-spark-done`.
- **Content/data:** Task text (max none enforced); scope prefix built from
  attachments/folders is inserted into the sent task, shown in composer as
  chips. Assistant text may contain `[lib-NNNN]` citation chips (sample:
  `see [lib-0001] for details`). Plan: title/rationale/numbered steps.
  Write: path + unified diff hunks. Done list: 3 checks max today.
  Session persists 7 days; task text is stripped on save (`session.ts`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Mode segments | ask/debug/build | Switch mode policy for next run | `modes.ts` MODE_POLICY via `spark.ts:290-295,334-339` | none | active pill + description changes | mode locked mid-run (busy disables run only) |
  | Attach from Library | "Attach from Library" | Toggle attach picker panel | `spark.ts:346-351` | none | picker opens below | empty library → guidance note |
  | Textarea | placeholder "ask ei to do something… (@Folder scopes the library)" | Task text; `@Name` scopes folder live | `parseFolderMentions` `spark.ts:381-393` | typing only | `@Folder` chip appears | unknown folder name → no chip, silent |
  | Run | "run" / "running…" | Start run (budget check → snapshot workspace → provider → plan/writes) | `act('run')` `spark.ts:399-442`; `AgentRun.create/start` | plan+write approvals are the confirm | status line phases; button disabled while busy | no provider → first-run note, nothing sent; budget → note (see library of dead-ends); provider error → `spark-error` strip |
  | Approve plan | "approve plan" | Allow proposed writes to be considered | `run.approvePlan()` `spark.ts:444` | this is the confirm | chip "plan approved" | path escape → blocked status |
  | Reject plan | "reject" | Stop; nothing changes | `run.rejectPlan()` | — | chip "plan rejected" | — |
  | Approve & apply | "approve & apply" | Apply that one file diff, then machine-verify | `run.approveWrite(id)` + `flushNativeWorkspace()` | per-file confirm | chip "approved"; DoD updates | flush failure → stays in memory, retried next act (`spark.ts:107-126`) |
  | Reject write | "reject" | Drop that change | `run.rejectWrite(id)` | — | status "change rejected…" | phase→rejected (see Known) |
  | Citation chip | `[lib-0001]` | Open that Library item | `openLibraryItem` `spark.ts:374-379` | none | jumps to Library detail | missing item → "no longer in the library" panel |
  | Remove attach × | "×" on chip | Detach item | `spark.ts:367-373` | none | chip disappears, re-render | — |
  | Add-a-provider (hint) | "add a provider" | Open Settings | `openSettings()` `spark.ts:343-345` | none | sheet | only when 0 providers |
  | Close picker | "close" | Close attach picker | `spark.ts:352-357` | none | panel hides | — |

- **States:**
  - *First-run:* no-provider hint + "No run yet. Add a provider…" note
    (release) / mock note (twin). No provider → run prints first-run note.
  - *Empty:* composer only, no status/messages.
  - *Loading:* button "running…", status "asking the provider…" /
    plan phases; composer remains editable but run disabled (`busy`).
  - *Populated:* messages + plan/write/DoD cards per run state; restored
    session shown display-only (approvals disabled — `restore()` nulls run,
    `spark.ts:148-155`).
  - *Error:* `spark-error` strip with message (`runError`, survives
    re-render); blocked-path status for escapes. Cause+recovery per message
    in 05_MESSAGES.
  - *Offline:* provider call fails → classified error strip; files/library
    context still visible. No offline badge (UNKNOWN intended).
  - *Permission denied:* workspace root revoked → run uses in-memory
    workspace, labelled only via unreachable advanced chips.
  - *Busy/progress:* phases `awaiting_plan`/`awaiting_write` statuses.
  - *Success:* "done — verified" + DoD pass items.
- **Rules/edge:** Reads during a run see the run-start snapshot (≤256 KB
  text, top level only, dirs skipped `spark.ts:85-98`); flush-back writes
  only diffs vs that seed. Task text never persisted (`session.ts`).
  Traces recording starts **off (no consent)** and there is **no consent
  UI** for traces (`spark.ts:133` hardcoded 'unset') — Brain consent is a
  separate system (brain_inspector.md).
- **Known problems:** Restored sessions are read-only with no explanation
  on screen; reject-one-write ends whole run (others stranded);
  advanced chips unreachable (J15); budget note points to a non-existent
  Settings control (J12); diff `@@` jargon; owner messages never shown
  (history reads one-sided); empty-task run is a silent no-op.
- **Planned changes:** Streaming render, risk tiers, skeptic reviewer,
  budget-governor UI — 06_FEATURES, specs in `docs/ei/design/specs/`.



===== 02_SCREENS/spark_attach_picker.md =====

# Screen: Spark — Attach-from-Library picker (panel)

- **Name / route / entry / exit:** Panel inside Spark composer
  (`data-testid=attach-picker`). Entry: **Attach from Library** chip on
  Spark (`spark.ts:303,346-351`). Exit: **close** chip, or unchecking all.
- **Purpose / job:** "Pick saved pages to include in this question."
- **When/how used:** Occasional (when asking *about* saved material);
  modal-ish but non-blocking — composer stays editable.
- **Status:** REAL. Proof: `spark.ts:258-284`; device walk `CAP` walk
  "spark-attach" (picker listing 5 seeded items with close). Screenshot:
  the panel is visible in pre-reload captures; current-clean capture in
  `CAP-spark-done` does not show it open.
- **Layout today:** Card under composer tools titled "attach from library"
  with **close** chip at right; one checkbox row per Library item
  (title-or-domain + domain muted). Empty library: note "The library is
  empty. Share a link or save one from the Library tab first."
- **Content/data:** All Library items (no limit enforced in code — long
  lists scroll page). Sample rows: `Example Domain — example.com`.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Checkbox row | item title/domain | Attach/detach item for next runs' scope | `setAttachedFromLibrary` `spark.ts:358-366` | toggle; × chip on composer removes | chip appears above composer; re-render | item deleted meanwhile → chip may dangle UNKNOWN |
  | Close | "close" | Hide panel (attachments kept) | `spark.ts:352-357` | none | panel collapses | — |

- **States:** First-run=empty note. Loading: library loaded sync. Error:
  none. Offline: items local, fine. Busy: checkboxes still toggle mid-run
  (affects next run only — not stated on screen). Success: scope chip.
- **Rules/edge:** Attachment set persists across visits in the session
  (`getAttachedFromLibrary`, `spark.ts:466`); folder `@` mentions are
  separate and combine (`buildScopedTask`).
- **Known problems:** Panel state survives tab switches (sticky open caught
  in captures) — reopening Spark later finds it open unexpectedly. No
  search inside picker. No "indexed only" filter (pending/failed items
  attach silently).
- **Planned changes:** None sourced directly; Library-composer unification
  is CANDIDATE (06_FEATURES).



===== 02_SCREENS/splash.md =====

# Screen: Splash

- **Name / route / entry / exit:** Splash. No route. Shown on every cold
  start over the app (`src/main.ts:55-70,76`). The user leaves by waiting;
  there is no tap-to-skip and no back handling.
- **Purpose / job:** Brand moment while the app boots; job is simply
  "wait a beat, then use the app".
- **When/how used:** Once per cold start, a few times a day. Not one-handed,
  not interactive.
- **Status:** REAL. Proof: `main.ts:55-70` (850 ms hold, 250 ms reduced
  motion, 300 ms fade); screenshot not captured (timing) — code-proven.
- **Layout today (top to bottom):** Full-screen `ei-bg` overlay, centred:
  ei wordmark SVG (168 px), then italic tagline "evolving intelligence"
  (`CAP` none; code `main.ts:59-62`, `src/core/config.ts` tagline).
- **Content/data:** Wordmark + tagline only. No data, no limits.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | (none) | — | — | — | — | auto fade | cannot be stuck: timers only |

- **States:** First-run = same splash. Empty/loading = itself. Populated =
  n/a. Error/offline/permission = splash still dismisses (boot does not
  depend on network). Busy = it *is* the busy state. Success = fade out.
- **Rules/edge:** `prefers-reduced-motion` shortens hold and removes the
  fade transition (`app.css` splash media query). Runs before first render.
- **Known problems:** 850 ms on every cold start even when everything is
  ready; no skip for repeat opens (old audit T-09 family). UNKNOWN whether
  intentional brand pause.
- **Planned changes:** None sourced. Designer may shorten/propose skip —
  keep wordmark+tagline lockup (`docs/design/REPORT_UI_UX.md` §6).



===== 03_COMPONENTS.md =====

# 03 — Components (reusable building blocks)

Every control family in the app today, its states, and designer rules.
Control scale/sanctioned shapes: `docs/design/CONTROLS.md` (quote-critical
rules are marked ★). Evidence: `src/styles/tokens.css`, `themes.css`,
`app.css`/`agent.css`/`library.css`, `src/core/sheet.ts`.

## Tokens (the palette contract)

- **Themes (5):** nightshift (default, dark teal), alabaster (light warm),
  obsidian (true black/blue accent), coastal (light cream/rust accent),
  midnight (dark indigo/violet accent). Each overrides `--ei-*` tokens;
  no component hardcodes hex. ★Designer rule: ship new colours as tokens.
- **Semantic colours today:** `--ei-danger #fb7185`, `--ei-ok #4ade80`,
  `--ei-warn #d97742` (nightshift values; each theme redefines all three —
  so "raw default red" was already replaced in tokens, though hues were
  only partly harmonised — see 07). Diff tints: `--ei-bg-add`, `--ei-bg-del`.
  Scrim: `--ei-scrim` 0.72 / `-high` 0.78.
- **Contrast (nightshift, computed 1G):** fg 17.27:1, accent 10.82:1,
  muted 9.61:1 on bg; worst text pair faint-on-surface2 5.42:1 — all ≥ AA
  4.5:1 (`tokens.css` header; full tables `evidence/G6-1.txt`, `G7-9.txt`).
- **Type:** UI = system sans stack; display/reading = Georgia serif
  (headings, library titles, takes, splash tagline); mono = ui-monospace
  (kickers, chips, stamps, diffs). No webfont downloads (offline).
- **Space/radius:** 4/8/12/16/24/32 scale; radius s8/m14/l20. ★Buttons use
  radius-m 14px; 999px pill reserved for circular icons, dots, badges,
  chips, segmented tracks, progress (CONTROLS.md).
- **Layout:** header 56, dock 64 + safe-area; content max 720 centred;
  z scale header5 < dock10 < sheets30 < splash100.

## Button (`.ei-btn` family)

Heights ★: sm 40 (`.ei-btn-sm`, row ops), default 48, lg 56 (primary CTA
e.g. Spark run). Variants: primary (accent fill, ink text, 600), secondary
(surface+line-strong), ghost (transparent muted — cancels), danger
(danger-outline, calm). States: default / `:active` pressed (translateY1 +
brightness, off under reduced-motion) / `:focus-visible` 2px accent ring
offset2 / disabled (opacity .5, no pointer). Radius-m always.

## Icon button (`.ei-icon-btn`) ★sanctioned circle

48×48 hit area, 34 visual ring, radius 999. Used: header gear, library
⌕/⚙, sheet close-class icons. Icon-only ⇒ aria-label mandatory (gear
"settings", search "search", settings "library settings" — all present).

## Chip (`.ei-chip`, `.ei-cap`)

Pill, mono 11px. States: default (line border, muted), `.is-ok` (ok-green
text+border — active folder, active provider, scope `@Folder`, mic),
capability variant `.ei-cap.is-on/.is-off` with "· unknown" suffix + source
in title attr. Chips are sometimes buttons (clickable) sometimes spans —
designer must make button-vs-label visually distinct (today: not always).

## Card / kicker / note / status

- **Card** `.ei-card`: raised surface, radius-l, padding; header row with
  mono uppercase kicker (`ei-card-kicker`: "plan", "new file", "settings").
- **Note** `.ei-note`: left-accent border callout for guidance/warnings.
- **Status** `.ei-status` (+`.is-ok/.is-err/.is-warn`): one-line mono-ish
  feedback strip; error = danger tint. Used for notices, verdicts, errors.

## Segmented control (mode switch)

Pill track (radius 999 ★allowed), segments ask/debug/build; active =
surface-hover fill. `role=group aria-label=mode`. Disabled state: none
code-side (switching mid-run changes next run only — see spark.md).

## Text inputs (`.ei-input`, textarea, select)

Surface fill, line border, focus-visible accent ring. Composer textarea
3 rows, resizable by OS only. Search/password/url variants via `type`.
Labels: provider form fields have visible <label> text; library search has
placeholder-only (a11y gap). Disabled: none observed except busy buttons.

## Sheet (modal bottom sheet) — `src/core/sheet.ts`

The one overlay primitive. Behaviours (contract): backdrop tap dismisses
unless `dismissOnBackdrop=false` (destructive confirms); Escape closes;
system back closes *and consumes* the pushed history entry (hash unchanged);
focus trapped (Tab cycles), initial focus = host (no visible ring — pixels
must not move), focus restored to opener on close; body scroll locked;
re-render rebinds without re-push. ⇒ **Every sheet must be designed with:
backdrop state, Escape/back = cancel (never confirm), focus return.**
Sheet content is a `.ei-sheet` card in `.ei-sheet-wrap` (scrim).
Settings sheet uses same primitive via its own wrap (`ei-settings`).

## Dock item

Icon 22px stroke + 10.5px mono label; spark = raised 34px accent disc
(translateY -4) ★sanctioned. Active = fg colour (others faint) —
Spark active indistinguishable (colour overridden by `.is-spark`).
Disabled style exists (opacity .45) unused today. `aria-current=page`.

## File row / breadcrumbs

Row: icon (▸/·) + name + meta (folder/size) + `···` op button (`.ei-file-op`,
40px sm height ★ — below the 48 target for standalone ops; CONTROLS allows
sm for row actions, designer brief should re-test). Breadcrumbs: text
buttons `.ei-crumb` 40px with `/` separators.

## Library card + status dot + tier chip

Card: letter tile (first letter of domain, accent), domain·time mono,
serif title, italic take blockquote, tier chip (uppercase: NO RATING YET /
PRIMARY…), right-top status dot (indexed=accent filled, fetching hollow
pulse?, failed=red-ish, meta/private greys — classes is-indexed/fetching/
failed/meta/private; meaning also in `title`+aria-label statusLabel).
Selected card `.is-selected` ring. Row ops select/move/delete are sm buttons.

## Citation chip (`.ei-cite`)

Inline button in assistant text rendering `[lib-NNNN]`; tapping opens
Library detail. States: default only.

## Diff lines

Hunk header mono `@@ -a,b +c,d @@`; add lines green tint + `+`, del red
tint + `-`, ctx plain. No per-line approve (whole-file approve) today.

## Definition-of-done item

Dot + label + status word (pass/fail/unverified) + detail mono; colours:
pass=ok, fail=danger, unverified=faint (never green unless proven).

## Progress bar

Transfer card: track + fill width %, `role=progressbar` aria 0-100,
state text beside. No indeterminate variant.

## Theme swatch

Circle button 48-class, active ring (outline accent). ⚠ In dark theme all
five render teal-ish in screenshot (swatch colour = theme accent, so in
nightshift they can't preview light themes) — designer fix needed.

## Wordmark / splash

SVG wordmark (ei script) + tagline lockup; sizes 168 splash / 96 empty /
header target. Monochrome currentColor ★provider logos likewise tinted.

## Empty/notice patterns

`.ei-empty` (wordmark + serif H1 + muted para + chip) = Build tab.
Inline `.ei-note` empties elsewhere (library/brain/models). No shared
"empty state" component with illustration — designer to unify.

## Snack/undo strip

Library undo + share snack: card row with Undo chip; auto-dismiss timing
UNKNOWN from UI code (set in library.ts handlers — designer: define).


## Appendix: every `data-testid` in code → screen file (completeness)

| testid | documented in |
|---|---|
| `build-soon` | shell_chrome.md / build_soon.md |
| `model-chip` | shell_chrome.md / build_soon.md |
| `open-settings` | shell_chrome.md / build_soon.md |
| `providers-chip` | shell_chrome.md / build_soon.md |
| `attach-from-library` | spark.md |
| `attach-picker` | spark.md |
| `composer-scope` | spark.md |
| `dod` | spark.md |
| `first-run-note` | spark.md |
| `plan-card` | spark.md |
| `provider-hint` | spark.md |
| `spark-error` | spark.md |
| `status` | spark.md |
| `write-card` | spark.md |
| `about-ei` | settings_*.md / provider_*.md / brain_*.md |
| `default-model` | settings_*.md / provider_*.md / brain_*.md |
| `key-input` | settings_*.md / provider_*.md / brain_*.md |
| `key-status` | settings_*.md / provider_*.md / brain_*.md |
| `kind-select` | settings_*.md / provider_*.md / brain_*.md |
| `mic` | settings_*.md / provider_*.md / brain_*.md |
| `model-list` | settings_*.md / provider_*.md / brain_*.md |
| `models-empty` | settings_*.md / provider_*.md / brain_*.md |
| `no-mic` | settings_*.md / provider_*.md / brain_*.md |
| `provider-list` | settings_*.md / provider_*.md / brain_*.md |
| `settings` | settings_*.md / provider_*.md / brain_*.md |
| `settings-notice` | settings_*.md / provider_*.md / brain_*.md |
| `theme-swatches` | settings_*.md / provider_*.md / brain_*.md |
| `validate-result` | settings_*.md / provider_*.md / brain_*.md |
| `confirm-sheet` | files*.md |
| `conflict-sheet` | files*.md |
| `dest-sheet` | files*.md |
| `file-list` | files*.md |
| `file-preview` | files*.md |
| `files-error` | files*.md |
| `root-broad-ack` | files*.md |
| `root-warning` | files*.md |
| `row-menu` | files*.md |
| `row-menu-wrap` | files*.md |
| `transfer-active` | files*.md |
| `transfer-percent` | files*.md |
| `transfer-state` | files*.md |
| `transfer-summary` | files*.md |
| `trash-list` | files*.md |
| `trash-view` | files*.md |
| `ask-with-selection` | library*.md |
| `library-composer` | library*.md |
| `library-composer-open` | library*.md |
| `library-empty` | library*.md |
| `library-item-detail` | library*.md |
| `library-move-sheet` | library*.md |
| `library-notice` | library*.md |
| `library-open-missing` | library*.md |
| `library-page` | library*.md |
| `library-search` | library*.md |
| `library-selection` | library*.md |
| `library-settings` | library*.md |
| `library-undo` | library*.md |
| `library-url-input` | library*.md |
| `share-preview` | library*.md |
| `share-sheet` | library*.md |
| `share-snack` | library*.md |
| `share-take` | library*.md |
| `brain-consent` | brain_*.md / settings sheet |
| `brain-corrupt` | brain_*.md / settings sheet |
| `brain-counts` | brain_*.md / settings sheet |
| `brain-dna` | brain_*.md / settings sheet |
| `brain-empty` | brain_*.md / settings sheet |
| `brain-list` | brain_*.md / settings sheet |
| `brain-notice` | brain_*.md / settings sheet |
| `brain-provenance` | brain_*.md / settings sheet |
| `brain-text` | brain_*.md / settings sheet |

Control classes (docs/design/CONTROLS.md) and where their states are
specified: `.ei-btn` / `.ei-btn-primary` / `.ei-btn-ghost` /
`.ei-btn-danger` / `.ei-btn-lg` / `.ei-btn-sm` (above + every Actions
table), `.ei-file-op` (files.md, files_row_menu.md), `.ei-lib-op`
(library.md), `.ei-crumb` (files.md), `.ei-icon-btn` (above, sanctioned
circles), `.ei-dock-item` (shell_chrome.md), `.ei-chip` / `.ei-cap`
(above), `.ei-theme-swatch` (settings_providers_list.md).



===== 04_DATA.md =====

# 04 — Data: every entity, lifecycle, and what the user can see/change

Storage truths that constrain design: keys never in JS storage; sessions
strip task text; brain/library are append-only event logs exported as
hash-chained JSONL snapshots. Sample values invented.

| Entity | Shape (where) | Lifecycle | User sees / can change |
|---|---|---|---|
| **Provider** | id, kind (openai/anthropic/gemini/openrouter/openai-compatible), name, baseUrl, keyRef, defaultModel (`providers/store.ts`, `registry.ts`) | add (validate) → active/inactive → pick model → delete (key destroyed) | list/detail/add screens; edit name/URL only at creation today (no edit screen) |
| **Key** | Native Keystore entry; JS holds keyRef + last4 only (`keys.ts`, `EiKeysPlugin.java`) | saveKey → keyInfo(last4) → deleteKey | "saved ····wxyz"; never viewable/copyable/exportable |
| **Model** | id, label?, contextTokens? from provider GET; cached 30 min (`settings.ts` fetchModels) | fetched on validate/refresh → pick default | picker list (● default), search filter; capabilities sourced (api/registry/user/unknown) — catalogue layer PLANNED UI |
| **Run** | id, task (stripped on save), mode, phase, statusLine, messages, plan, writes, DoD (`types.ts`, `session.ts`) | create→plan→approve→writes→verify→done/rejected/blocked; saved 7d TTL | Spark cards; restored runs display-only |
| **Plan** | title, rationale, steps[{id,text}] (`types.ts`) | proposed→approved/rejected (once) | plan card; approve/reject |
| **Write proposal** | id, path, diff{hunks,created}, status proposed/approved/rejected (`writegate.ts`) | proposed→approved(applied+flushed)/rejected | write card diff; approve & apply / reject per file |
| **DoD check** | id,label,status pass/fail/unverified,detail (`dod.ts`) | derived during run | done card; read-only |
| **Workspace root** | uri,name,kind(internal/external),writable,volumeRoot,entryCount (native RootInfo) | pick (SAF) → ack broad → lose/re-pick (`rootguard.ts`) | Files chips+breadcrumbs; choose/ack actions |
| **File/folder** | name,path,isDirectory,size,lastModified (native listing) | browse→preview(copy/move/rename/trash) | list+preview; ops via sheets |
| **Copy/transfer** | copyId,bytes,total,percent,state copying/paused/resumed/conflict/done/cancelled/failed (native) | start→progress→done/cancelled/failed | transfer card % + pause/resume/cancel |
| **Trash item** | id,name,kind,bytes,originalPath,trashedAt,indexed (native) | trash→restore/purge(confirm) | trash panel restore/purge/close |
| **Library item** | id lib-NNNN,url,canonicalUrl,title?,domain,favicon?,ownerTake,folderId,addedAt,fetchStatus,tier,parseAttempts,excerpt,error?,privateReason?,source (`library/types.ts`) | save(pending)→fetching→indexed/failed(private/metadata-only)→retry/metadata-only→delete(+undo) | card/detail; select/move/delete/retry/mark-metadata |
| **Library folder** | id fold-NNNN,name,createdAt,order; General=fold-0001 const | create(+ chip) → move items in (no rename/delete UI today — UNKNOWN) | chips All/<folders>/+; move sheet |
| **Tier rating** | domain→Primary/Established/Social/Unrated map in Library meta | set per domain (settings) | tier selects; card chips |
| **Memory record (Brain)** | id dec-/fail-NNNN,kind decision/failure/constraint,title,text,workspace,scope,status proposed/active/superseded/retracted,confidence,provenance{traceIds,evidenceRefs},createdBy,supersedes,tags,principle, failure fields… (`brain/types.ts`) | propose→confirm(owner)→active→supersede/retract/delete (events) | inspector list/detail/delete; consent toggle; counts/DNA |
| **Brain event** | seq,ts,type propose/confirm/supersede/retract/delete (`brain/types.ts`) | append-only log; snapshot export/import | counts "log N"; snapshot file |
| **DNA (derived)** | lines derived from active principle decisions (`brain/dna.ts`) | recomputed; stale flag if principles changed | "DNA lines N [· stale]" — read-only today |
| **Evolution proposal** | — does not exist in code — | PLANNED (proposal→shadow→approve→promote/rollback) | nothing today (J11) |
| **Ledger entry (project)** | evidence/LEDGER.md rows (dev-process, not app data) | appended per verification cmd | not in app; atlas cites AT-NNN |
| **Snapshot (library/brain)** | hash-chained JSONL lines in ei-home/<dir>/snapshot-<ts>.jsonl | export→import latest (quarantine bad lines) | export/import buttons + notices |
| **Budget state** | dayTokens,dayCap,taskCap,dayKey (native prefs) (`budget.ts`, EiKeysPlugin) | tokens accrue per completion; day rolls over; caps set only via native budgetSetCaps (no UI) | Spark refusal note only; no usage screen |
| **Trace** | id,ts,type,actor,payload(redacted),result,trainable:false (`traces.ts`) | recorded only if consent granted (no UI grant today) | advanced chip "traces: off (no consent)" — no viewer |
| **Session** | envelope{v1,savedAt,state sans task text} localStorage ei-session-v1, 7d TTL | save each run → restore display-only → expire | returning to Spark shows last run |
| **Theme/prefs** | ei-theme, ei-advanced flag (localStorage `prefs.ts`) | set on tap; advanced flag unreachable | swatches; advanced chips (hidden) |
| **Catalogue snapshot** | models.dev dated snapshot, 330 providers (`catalogue/snapshot.json`) | hint layer, bundled; refresh UNKNOWN | no screen yet (PLANNED) |
| **Canopy folder** | ei-home/canopy subfolder exists (initHome) | UNKNOWN purpose in UI (no Canopy screen) | visible only as Files folder |

## Cross-cutting lifecycles a designer must respect

- **Nothing auto-applies:** writes, memory activation, provider activation
  are owner actions. Any new AUTO tier must re-litigate this (07).
- **Append-only memory/snapshots:** "delete" = tombstone event; exports
  carry history. Privacy copy must not promise byte-erasure.
- **Quota numbers to surface honestly:** run snapshot 256 KB, page fetch
  2 MB, model list render 200, session 7 days, model cache 30 min.
- **IDs leak into UI** (lib-0001, dec-0001, fold-0002): citations need them;
  finals should keep ids available but de-emphasise (designer call).



===== 05_MESSAGES.md =====

# 05 — Messages: every user-facing string, when it appears, calmer rewrites

Source strings are quoted from code (file:line). "Target" = suggested
calmer rewrite where tone is harsh/technical/jargon (owner req 5: calm,
specific, recoverable). Only messages that *reach the user* are listed;
pure log strings excluded. Invented samples only.

## Spark / runs (`src/ui/spark.ts`, `src/agent/runloop.ts`, `src/agent/dod.ts`)

| Message (today) | When | Source | Target rewrite |
|---|---|---|---|
| "No provider configured yet. Add one in Settings → Providers — your key stays on this phone. Nothing was sent." | Run with no provider (release) | spark.ts:407 | keep (already calm) |
| "Budget reached: <reason>. Raise the cap in Settings → Providers or wait for tomorrow. Nothing was sent." | Governor refusal | spark.ts:416 | "Today's limit for this provider is reached, so nothing was sent. You can raise the limit in Settings, or carry on tomorrow." — **and build the missing Settings control** |
| "asking the provider for a plan…" | Run starts | runloop.ts:77 | keep |
| "answered — no plan or writes were proposed" | Ask-mode answer | runloop.ts:119 | keep |
| "plan ready — waiting for your approval" | Plan proposed | runloop.ts:133 | keep |
| "plan rejected — nothing was changed" / "change rejected — the workspace is unchanged" | Rejects | runloop.ts:168,196 | keep (exemplary) |
| "blocked — <SECURITY_VIOLATION message>" | Path escape attempt | runloop.ts:151 + writegate | "That change points outside your chosen folder, so it was stopped. Nothing was written." (hide SECURITY_VIOLATION code) |
| "<N> change(s) awaiting your review — nothing applied yet" | Pending writes | runloop.ts:221 | keep |
| DoD headlines: "done — every checklist item has evidence" / "not done — N item(s) failed" / "not done — N item(s) still unproven" / "not done — the final message claims more than this turn's evidence shows" | Run end | dod.ts:73-79,109-112 | keep honest pattern; "unproven" → "not checked yet" |
| "No file exists after approval." | Machine verify, empty ws | spark.ts:144 | "The approved change didn't produce a file, so this isn't marked done." |
| "Machine check: N file(s) present (…)" | Verify detail | spark.ts:145 | keep (evidence tone) |
| Advanced chips: "provider: mock (demo)", "workspace: demo workspace", "traces: off (no consent)" | Advanced on (unreachable) | spark.ts:310-312 | plain labels; "demo workspace" → "temporary workspace (files won't be saved)" |
| Twin note: "No run yet. Build mode with the offline mock provider proposes one file write, so you can approve or reject a real hunk diff." | Twin, no run | spark.ts:329 | release equivalent exists; twin-only wording ok |

## Providers (`src/ui/settings.ts`, `validate.ts`, `budget.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| Verdict line: "`<state> · <statusClass> · <type?> · <message>`" e.g. `bad-key · 401 · key rejected…` | After validate/fetch | settings.ts:385 | **Worst offender**: render only the human message + one calm next step. e.g. "That key wasn't accepted (401). Check you copied the whole key, then try again." |
| "paste a key first — ei cannot validate without one" | Save empty key | settings.ts:409 | "Paste your provider's key to continue." |
| "no key saved — add one first" | Fetch w/o key | settings.ts:378 | keep pattern, capitalise |
| "the key could not be saved: <native error>" | Keystore fail | settings.ts:447 | + recovery: "…Try again; if it keeps happening, restart ei." |
| "no key saved for OpenRouter" (refused) | Special-case probe | validate.ts:86 | "Add a key for this provider first." |
| "the provider response was too large to read" | Oversize body | validate.ts:108,162 | "That provider sent more than ei can read at once. Try again, or choose another provider." |
| "the request could not be built" | Client build fail | validate.ts:42,63 | "ei couldn't prepare that check. Try again." (+ keep detail in advanced) |
| "budget state unavailable (<code>)" / "daily budget reached (N tokens)" / "task budget reached (N tokens)" / "budget reached" | Governor | budget.ts:65,79,82,89 | plain: "ei can't read today's usage right now, so it stopped." / "Today's budget is used up (N tokens)." |
| "provider deleted" | After delete | settings.ts:477 | keep |
| Hint: "No provider yet. ei needs one to run anything…" (+ button) | Spark, 0 providers | spark.ts:251-255 | keep (model calm copy) |
| Empty list: "No providers yet. Add one and paste its key — …never sent back to the app." | Settings list | settings.ts:118 | keep |

## Files (`src/ui/files.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| "broad root in use — ei keeps its own files in ei-home" | Acked broad root | files.ts:256 | keep meaning; "You're using a wide folder. ei keeps its own files in ei-home." |
| Broad-root card body (dedicated-folder advice) | Unacked broad root | files.ts:94-98 | keep |
| Conflict: "<path> already exists in that folder. ei never overwrites silently." + buttons overwrite it/cancel | Name clash | files.ts:219-225 | keep copy; swap button emphasis (cancel primary-safe) |
| Purge confirm: "purge permanently? … is removed for good. This cannot be undone." | Purge | files.ts:621-622 | keep; add filename not id |
| "restored <id>" / "purged <id>" | Trash ops | files.ts:610,634 | use item *name*, not trash id |
| "<mode> cancelled — nothing was overwritten" | Transfer cancel | files.ts:477 | keep |
| "the drive stayed disconnected, so nothing was written" | Copy after disconnect wait | files.ts:586 | keep (exemplary) |
| "External drive disconnected. Operation paused." | Transfer pause | files.ts:137 | keep |
| "<mode> failed: <native error>" | Transfer fail | files.ts:588 | append recovery: "…Your files are unchanged." when true |
| "unknown origin" | Trash meta (older items) | files.ts:160 | "Original place not recorded" |
| `SECURITY_VIOLATION: …` (empty path/absolute/backslash/nul/encoded traversal/escapes root) | Guard rejects | workspace/native.ts:105-118 | never show code: "That name isn't allowed. Use letters, numbers and spaces." per-cause |

## Library (`src/ui/library.ts`, `src/library/pipeline.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| Status words: indexed/fetching/waiting to fetch/metadata only/private/failed/retry scheduled | Card dot title + detail | library.ts:118-125 | "waiting to fetch"→"waiting"; keep rest |
| "TLS chain untrusted" (card + detail mono) | TLS failure | library.ts:124,241 | "This site couldn't be verified securely on this phone. Your link and note are kept." (detail body already calm — promote it to the chip) |
| Detail private note: "This item is private (<reason>); its page text was never fetched…" reasons: "login wall or credential-looking link" | Private item | library.ts:234 | "ei didn't fetch this page because it looks private (it may need a sign-in, or the link contains personal details)." |
| Detail TLS note (full calm paragraph) | TLS detail | library.ts:242 | keep verbatim |
| Fetch errors: "body exceeds 2 MB", "too many redirects", "redirect without location", "malformed redirect", "login redirect", "redirect loop", "login wall (<status>)", "content type not allowed: …", "network: …", "redirect target refused" | Pipeline failures (detail/card) | pipeline.ts:104-170 | map each to one calm sentence + recovery (Retry / metadata-only). e.g. 2 MB → "This page is too large for ei to save (over 2 MB). You can save just its title and link." |
| Notices: "saved <domain>" / "already saved <domain>" / "not saved: <reason>" / "paste a link first" / "folder <name> added" / "removed from library" | Save/delete ops | library.ts:469-620 | capitalise; "not saved: invalid link" → "That doesn't look like a link. Paste a full address starting with https://." |
| "share not saved: <reason>" | Share intake refuse | library.ts:478 | + recovery sentence |
| Snapshot: "exported N item(s) to <path>" / "export failed: …" / "no snapshot found in ei-home/library" / "import refused: …" / "imported N item(s); K line(s) quarantined" | Snapshot ops | library.ts:706-743 | plain: "Saved a backup copy." / "That backup couldn't be read, so nothing changed." / "N damaged lines were skipped; the rest imported." (hide path unless advanced) |
| "tier set for <domain>" | Tier change | library.ts:703 | keep |
| Empty: "No links here yet. Share a link from any app or paste one below — it is saved at once in <folder>." | Empty list/filter | library.ts:187 | distinguish no-filter-results: "No saved pages match that search." |
| Undo snack text (library-undo/share-snack) | After delete/share-save | library.ts:316,378 | keep + "Undo" chip (exists) |
| Missing: "That item is no longer in the library (<id>)." | Citation to deleted item | library.ts:229 | keep, drop id |

## Brain (`src/ui/brain.ts`, `src/brain/store.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| "memory is not fully trusted: <reason>" | Corrupt/too-new log | brain.ts:55 | "Some saved memory couldn't be read safely (<reason>). The readable records are shown below." |
| Store reasons: "store schema vX is newer than this build…; memory left empty", "N unreadable event(s) skipped", "store unreadable: …" | Load failures (via banner) | store.ts:168-191 | plain versions as above |
| Empty: "Nothing recorded yet. Memory records decisions and failures only after you confirm them." | No records | brain.ts:60 | keep |
| Consent: "recording: granted/unset/denied · turn recording on/off" | Inspector | brain.ts:53 | "Memory recording is on/off" |
| Snapshot msgs (mirror library, "events", "ei-home/brain", "quarantined") | Brain snapshot | brain.ts:98-130 | plain versions; hide paths |
| Delete confirm: "Deleting <id> removes it from memory, from the graph and from Project DNA. This cannot be undone." | Delete record | brain.ts:91 | "Delete this memory? It will also leave Project DNA. This can't be undone." |
| Guard msgs (mostly internal): "memory consent is not granted; nothing was recorded", "a record needs a title and a text", "evidence does not resolve: …", "no record <id>", "<id> is <status>; only a proposal can be confirmed" | Engine guards (may surface via notices) | store.ts:228-300 | user versions: "Recording is off, so nothing was saved." etc. |

## Sheets, confirms, empties, toasts (cross-screen)

| Message | When | Source | Target |
|---|---|---|---|
| Provider delete: "Delete <name> and its stored key? The saved key is destroyed; the model list cache is cleared. This cannot be undone." + "delete for good" | Provider delete | settings.ts:218 | keep (add: "You can add the provider again later.") |
| "working…" (sheet header) | Busy in settings | settings.ts:249 | "Please wait…" |
| Build tab paragraph ("Soon you will ask ei to build… Nothing about this tab is faked…") | Build tab | shell.ts:56 | keep verbatim (honesty exemplar) |
| About-ei paragraph | Settings list | settings.ts:125-131 | keep; split claims into bullets for scanning |
| Attach empty: "The library is empty. Share a link or save one from the Library tab first." | Attach picker | spark.ts:275 | keep |
| Models empty: "No model list yet. Validate, or refresh — the list is cached for 30 minutes." | Provider detail | settings.ts:201 | "No models loaded yet. Tap Validate or Refresh models." |
| "No run yet. Add a provider in Settings → Providers to start — nothing is sent until you do." | Spark release empty | spark.ts:330 | keep |

## Tone audit summary for the designer

Worst (fix first): (1) provider verdict code-dump, (2) SECURITY_VIOLATION
codes reaching status lines, (3) pipeline error codes on library cards,
(4) snapshot path/quarantine jargon in notices, (5) "TLS chain untrusted"
as the *short* label. Best (keep as house style): rejects, broad-root,
drive-disconnected, TLS detail paragraph, no-provider hint, Build tab.
Global rule (req 5): no all-caps codes, no raw ids where a name exists,
every error names cause + recovery + "nothing was changed/sent" when true.



===== 06_FEATURES.md =====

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
| Files: root pick/ack, browse, preview, new folder, ei-home init, copy/move w/ progress+pause, trash/restore/purge, conflict-safe (no rename UI exists) | Files | files.ts, walk |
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



===== 07_DESIGN_CONSTRAINTS.md =====

# 07 — Design constraints (platform, limits, and things that must never change)

## Platform

- **Capacitor WebView on Android** (`capacitor.config.json`: appId
  `com.ei.agent`, webDir `dist`, androidScheme https, mixed content off,
  input capture on, logging none). All UI is HTML/CSS/JS inside Android;
  TalkBack sees the web accessibility tree — semantic HTML + aria-labels
  are the a11y path (no native-widget guarantees).
- **Portrait first, landscape supported**: layout is one centred column
  (max-width 720px) in both; landscape shots (`screenshots/landscape/`)
  show the same column with more vertical waste. Design must work at
  ~360–520dp wide, any height; no multi-pane layouts exist today.
- **Safe areas**: header padded by `safe-area-inset-top`, dock by bottom
  inset (`tokens.css`). Gesture-nav phones: dock must clear the gesture bar.
- **Offline/fonts**: zero webfont downloads (system sans/serif/mono);
  app works fully offline except provider calls + page fetches. No
  service-worker/offline badge exists.
- **Performance**: library fetch/render is incremental (known large-page
  handling: 2 MB cap); model lists cap render at 200; run snapshot caps
  at 256 KB. Image-heavy redesigns must budget for low-end WebView scroll.

## Ergonomics / accessibility (req 7 — current truth)

- Touch targets: ★ scale 40 sm / 48 default / 56 CTA (CONTROLS.md),
  sanctioned circles 48 hit / 34 visual. Row `···` and sm ops are 40 —
  below 48; designer should re-verify with owner (old audit risk).
- One-handed: dock bottom-centre Spark disc is the primary action;
  run/approve buttons sit low or mid-card. Sheets are bottom-anchored.
- Contrast: all text token pairs ≥4.5:1 computed per theme (evidence
  tables G6/G7). Status dots/caps also carry text labels (title/aria) —
  never colour-alone for meaning (muted by "unknown" suffix text).
- Reduced motion: splash shortens; pressed-state transform disabled;
  sheet transitions UNKNOWN from reduced-motion audit — designer must
  specify + verify.
- TalkBack: dock `aria-current`, icon buttons labelled, progressbar role;
  but placeholder-only labels (library search), suffix-only unknowns, and
  bracket citations `[lib-0001]` read poorly — specify spoken forms.
- System back: sheets consume back via history push (sheet.ts); tabs are
  hash routes — back behaviour across tabs needs designer verification.

## Navigation rules (observed, keep or consciously change)

1. Four dock tabs only; Spark is default landing (unknown hash → Spark).
2. Settings is a **sheet over any tab**, with internal views (list/add/
   detail/brain/record/confirm) — never a tab. Brain is reached *only*
   via Settings → brain (discoverability problem).
3. Library panels (settings/search/composer/detail) are **in-page**
   replacements/toggles, mutually sticky across tab switches (state kept).
4. Sheets: one at a time; Escape/back/backdrop = cancel, never confirm;
   destructive confirms ignore backdrop.
5. Citation tap = tab jump + open detail (only cross-tab deep link today,
   plus OS share → Library).

## Colour/tone rules (req 5 — target state vs today)

Target: one harmonised palette; semantic colours derived, no raw default
red; calm error copy. Today: semantic tokens exist per theme
(danger/ok/warn redefined ×5 themes) but hues are still "patched default"
(RGB reds/greens/blues) per `docs/design/REPORT_UI_UX.md`; swatch preview
fails in dark theme; provider logos: none shown yet (monochrome rule
applies when catalogue lands). Designer brief: re-derive the whole
semantic ramp from each theme's accent family and re-verify AA pairs.

## Must never change (safety behaviours — redesign around, not over)

1. **Per-write approval**: nothing the agent proposes is written without
   the owner's tap on that diff (reject = unchanged workspace).
2. **Plan approval gate** before writes are considered; escape-path
   attempts blocked before any write, with honest "blocked" status.
3. **Keys**: typed once, stored natively, never rendered back (only
   last-4), never in exports/logs/screenshots; validation = 1 GET.
4. **Destructive confirms**: provider delete, brain delete, trash purge,
   conflict overwrite — two-step, backdrop-proof, Escape-cancels.
5. **Consent**: traces/Brain recording off until granted; redaction
   before record (never display-then-redact).
6. **Honesty labelling**: demo labelled demo; unknown capabilities say
   "unknown"; unfinished surfaces say so (Build tab); memory not injected
   says so. No fake success, no silent failures.
7. **Budget pre-send check**: runs/providers refuse *before* network when
   caps hit; caps settable only by owner path, never by agent output.
8. **Library fetch guards**: private/credential links never fetched;
   TLS-untrusted text discarded; 2 MB cap; results explain themselves.
9. **Workspace scope**: relative paths only; `..`/encoded traversal refused
   in JS *and* native; trash-before-delete for files.
10. **Append-only memory**: edits are new events; deletes are tombstones;
    snapshots hash-chained; tamper quarantined, never trusted.

## Numbers a designer can quote

Session 7 days · model cache 30 min · run snapshot 256 KB · page cap
2 MB · model render cap 200 · splash 850/250 ms · dock 64dp+inset ·
header 56dp · content max 720px · touch 40/48/56 · themes 5 · providers
built-in presets 4 (+custom) · catalogue snapshot 330 providers (no UI).



===== 08_GLOSSARY.md =====

# 08 — Glossary (every term a designer will meet)

Plain definitions; "UI reads as…" notes where the app's wording differs.

- **Activity feed** — PLANNED "what ei did" log with undo. Not built.
- **Advanced chips** — Small status labels (provider/workspace/traces/
  library) gated by an "advanced" flag. Flag exists; toggle UI missing.
- **Ask / Debug / Build (modes)** — Spark's three agent modes. Ask =
  answer only, never writes. Debug/Build = plan + proposed file changes
  behind approvals. (Debug vs Build difference is policy depth; both gated.)
- **Attach / scope** — Library items (or an `@Folder`) included as context
  for a Spark run. Composer shows them as chips.
- **Brain** — ei's memory store (decisions/failures/constraints) + its
  inspector screen inside Settings. "DNA lines" = distilled principles.
- **BYOK** — Bring Your Own Key: owner supplies their provider API key;
  ei has no account/server of its own.
- **Budget governor** — Token caps (daily/task) checked before sending;
  enforced natively. Caps UI missing today.
- **Canopy** — PLANNED memory metaphor (seed→tree) from inherited spec;
  `ei-home/canopy` folder exists, no screen. UNKNOWN product intent.
- **Citation chip `[lib-0001]`** — Tappable reference in an answer to a
  saved Library page; opens it.
- **Composer** — Spark's task text box + attach/scope chips + run button.
- **Consent (two kinds)** — *Brain recording* consent (toggle in Brain
  inspector) vs *traces* consent (no UI; always unset today). Don't merge.
- **Definition of Done (DoD)** — Checklist (plan approved / change applied
  / machine-verified) deciding if a run may be called done. Unproven ≠ pass.
- **Dialect** — Provider wire format: openai-chat, openai-responses,
  anthropic-messages, gemini.
- **Dock** — Bottom 4-tab bar: files / spark / library / build.
- **ei-home** — ei's own subfolder inside the chosen root (brain, canopy,
  library, traces, trash). Created by "create ei-home".
- **Evolution / Think Tank** — PLANNED self-improvement: proposals →
  shadow tests → owner approve → promote/rollback. Engine not built.
- **Folder mention `@Reading`** — Typing @FolderName in Spark composer to
  scope all items in that Library folder.
- **JSONL snapshot** — Backup file format (one JSON object per line,
  hash-chained so tampering is detectable/quarantined).
- **Keystore** — Android's encrypted key vault; provider keys live there,
  outside the web pages.
- **KeyRef / last4** — JS-side pointer to a stored key / its last 4 chars
  ("saved ····wxyz"). The key itself is never accessible to pages.
- **Kind (provider)** — Preset family: OpenAI, Anthropic, Gemini,
  OpenRouter, OpenAI-compatible (custom).
- **Metadata-only** — Library save/failure mode keeping title+domain+take
  with no page text fetched/stored.
- **Mock provider** — Offline fake brain for tests/twin demos; labelled
  "(demo)". Release builds exclude it.
- **Plan / write gate** — Plan card (approve/reject) then per-file diff
  cards (approve & apply/reject). The core safety interaction.
- **Preset** — Built-in provider configuration (base URL + dialect).
- **Project DNA** — Distilled active principles from Brain decisions,
  shown as a count; intended as memory core (not yet injected).
- **Provenance** — A record's evidence trail: trace ids + typed refs
  (`file:path#Lx`, `test:id`, `commit:sha`…).
- **Quarantined (snapshot line)** — A tampered/unreadable backup line that
  import skips while loading the good prefix.
- **Risk tiers** — PLANNED published policy: which actions need approval
  vs run automatically. Today: all writes need approval.
- **Root (workspace root)** — The one folder (via Android picker) ei may
  read/write; "broad root" = a wide folder like Documents.
- **Run snapshot** — Copy of workspace text loaded at run start (≤256 KB);
  approved diffs flush back afterwards.
- **Skeptic reviewer / crew** — PLANNED multi-agent roles: builder +
  reviewer with visible veto/dissent. Not built.
- **Sheet** — Bottom modal overlay (settings, menus, confirms) with
  backdrop/Escape/back dismissal; destructive confirms are backdrop-proof.
- **Snapshot (run/workspace)** — see Run snapshot; distinct from JSONL
  *snapshot exports* (backup files).
- **Take** — The owner's one-line note on a saved page ("my take on this").
  Never used as the item's title.
- **Tier (Library)** — Source-trust rating Primary/Established/Social/
  Unrated, set per domain. "NO RATING YET" = Unrated display.
- **TLS chain untrusted** — Page's certificate chain not trusted by the
  phone (platform limit); ei keeps link+take, discards text, says why.
- **Twin build** — Test/debug build (`.test` package) with mock provider
  and debug hooks; release build excludes both. Screenshots are twin.
- **Verification tier / capability source** (catalogue) — How much ei
  trusts preset facts (fixture/docs/unverified) vs where a capability
  claim came from (api/registry/user/unknown). Unknown ≠ false.
- **Workspace** — The seeded in-memory copy the agent works on during a
  run, flushed to the real root on approval.



===== screenshots/INDEX.md =====

# Screenshots index — atlas captures

## Protocol actually used (honest limits)

- **Not** the deterministic capture build from `docs/ei/design/specs/CAPTURE_MODE_SPEC.md`:
  that build (`EI_CAPTURE=1`, seeded clock/ids, pointer-free) is **PLANNED,
  not built** (no `EI_CAPTURE` in `src/`). These captures are seeded
  **twin-build** shots: the app's own test-only debug hooks
  (`src/library/debug.ts`, `src/brain/debug.ts`, `src/agent/providers/debug.ts`)
  seeded invented sample data, the page was reloaded between shots to clear
  sticky panel state, then a plain device screenshot was taken.
- Build on device: twin `8c96bb6` (2026-12-15), portrait 1080×2400-class
  phone, Android 14-class (SDK 37 device). Theme: nightshift (dark).
- Sample data is invented: Library items `example.com`,
  `wikipedia.example.org`, `news.example.net` with takes "proof take one" /
  "background reading"; Brain shows the project's seeded demo records
  (provider-keys decision, bridge-logging failure — generic, not personal).
  Spark "done" state is a seeded saved session ("Create a greeting file").
- Files was captured **inside `ei-home` only** (system subfolders: brain,
  canopy, library, traces, trash). The chosen-root listing of the test
  phone was deliberately **not** captured: it contains personal file names,
  which this atlas must never publish.
- Settings list shows one test-fixture provider left by earlier device
  proofs (`fake-miderr`, model `fake-1`) — invented test data, no key.
- A small system back-gesture chevron appears at the left edge of some
  shots; that is the phone's gesture UI, not part of ei.

## Captures

Portrait (`portrait/`):

| File | Screen/state | Atlas entry |
|---|---|---|
| `spark-empty.png` | Spark, no run yet (twin mock note) | 02_SCREENS/spark.md |
| `spark-done.png` | Spark, completed build run: status, message, plan card, write card, done list | spark.md |
| `files-home.png` | Files inside ei-home, broad-root warning, root chips | files.md |
| `library-list.png` | Library list, 3 seeded items, folder chips, composer collapsed | library.md |
| `library-settings.png` | Library settings panel (tiers, metadata-only, snapshot) | library_settings.md |
| `library-detail.png` | Library item detail panel (first card) | library_item_detail.md |
| `settings-list.png` | Settings sheet over Build: providers, theme swatches, About, add/brain/close | settings_providers_list.md |
| `settings-add.png` | Add-provider form (preset kind) | provider_add.md |
| `brain-list.png` | Brain inspector list | brain_inspector.md |
| `brain-record.png` | Brain record detail | brain_record.md |
| `provider-detail.png` | Provider detail (test fixture) | provider_detail.md |
| `build.png` | Build tab "coming next" empty state | build_soon.md |

Landscape (`landscape/`): `spark-done`, `library-list`, `files-home`,
`settings-list`, `build` — same stated screens rotated; layout stays a
single centred column (max 720px) in both orientations.

## Not captured (UNKNOWN / unreachable on this device state)

- Splash (850 ms — code-proven only, `src/main.ts:55-70`).
- First-run with zero providers (device already has a test provider;
  code-proven states in spark.md/settings files).
- OS share sheet → Library share preview (needs a share intent from
  another app; component code-proven, E4a evidence exists in repo history).
- Real-key validation success/failure, budget-cap refusal, offline states,
  failed-fetch classes (tls/over-cap/private), copy progress/conflict
  sheets, provider-delete confirm — all code-proven; see each screen file.
- Light themes (alabaster) — swatches tap-proven in walk, not shot.



===== ATLAS_SUMMARY.md =====

# Atlas summary (two pages — read this first)

## The idea

ei is a private, phone-only AI agent ("evolving intelligence"). The owner
brings their own provider key (stored in Android Keystore, never shown
again); there is no ei account or server. ei answers questions, and —
its signature — plans small tasks and proposes file changes as diffs the
owner approve/rejects one by one. It keeps a private Library of saved
pages (share-to-save, fetched natively, cited back into answers), works
in one owner-chosen folder with a trash, and records confirmed decisions/
failures in a viewable "Brain". Memory is recorded but **not yet used**;
the evolution engine, builder, and crew are planned, not built. Every
screen honestly labels demo/unknown/missing behaviour.

## Screen map

```
Splash (850ms) → App chrome: header (model chip · gear) + dock
├─ files      Files list · preview card · row-menu/dest/conflict/confirm sheets · trash panel
├─ spark ★    modes ask/debug/build · composer+attach picker · plan card · write-gate diffs · done checklist
├─ library    list+folders+search · composer · settings (tiers/snapshot) · item detail · move/share sheets
└─ build      "coming next" empty state (honest placeholder)
Settings sheet (over any tab): Providers list+themes+About → Add provider → Provider detail → Brain (list/record/delete)
```
22 screen files in `02_SCREENS/`; every sheet/panel/state is written up
with actions, failures, and proof. Captures: `screenshots/` (seeded twin,
current build, portrait + landscape mains).

## The ten journeys that matter most

1. **J5** Run a task → approve a write → see it in Files (the signature flow).
2. **J4/J8** Ask, including with Library attachments/citations.
3. **J2/J3** Add a provider (preset/custom) and validate — BYOK trust moment.
4. **J7** Share a page from another app into Library (+undo).
5. **J13** Recover from failed fetches (TLS/large/private) — honesty showcase.
6. **J9** Browse/move/trash files safely (conflict sheets).
7. **J10** Review/delete memory in Brain (+consent).
8. **J1** First run (provider first; folder second — needs clarifying).
9. **J6** Reject plan/write (safe no-op).
10. **J14** Export/import snapshots (Brain/Library).
Missing journeys (design them new): J11 evolution approve/revert, J12
budget-cap recovery (control doesn't exist), voice, activity feed.

## The ten biggest design problems today

1. **Colour truthfulness (req 5)**: semantic hues are patched defaults, not
   one harmonised palette; theme swatches are indistinguishable teal discs
   in the dark theme (`CAP-settings-list`).
2. **Technical error voice**: provider verdict is a code-dump
   (`bad-key · 401 · …`); `SECURITY_VIOLATION …` and fetch codes like
   "body exceeds 2 MB" reach users raw (05_MESSAGES targets given).
3. **Budget dead end**: Spark says "raise the cap in Settings" — no such
   control exists; hitting a cap strands the owner.
4. **Dead wiring**: "advanced" flag has a handler but no toggle; traces
   consent has no UI at all; two different "consents" (Brain vs traces).
5. **Brain is buried** (Settings → brain) and creation/confirmation of
   memories has no in-app home; provenance refs are dead text.
6. **Library state stickiness**: settings/search/composer/query persist
   invisibly across tabs; delete has no confirm (undo only); TLS short
   label is the harshest string in the app.
7. **Files friction**: tiny `···` targets (40px < 48), preview renders
   below the fold, name-entry reuses sheet styling confusingly.
8. **Spark edges**: restored runs are silently read-only; rejecting one
   write strands siblings; `@@` diff jargon; empty-task run = silent no-op.
9. **Navigation legibility**: no header titles (screen name not rendered);
   Spark's dock item always accent so its active state is invisible;
   40px row targets undercut req 7.
10. **Trust story incomplete**: no activity feed ("what ei did"), no
    evolution surface, Build dock slot is an empty promise — the app's
    differentiators are currently invisible where users look for them.

Full detail: `01_JOURNEYS.md`, `02_SCREENS/`, `05_MESSAGES.md`,
`07_DESIGN_CONSTRAINTS.md`. Hand-off brief: `DESIGN_AI_PROMPT.md`.



===== DESIGN_AI_PROMPT.md =====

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



===== DESIGN_AI_PROMPT_SHORT.md =====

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



===== PASTE_TO_CLAUDE.md =====

# PASTE_TO_CLAUDE — atlas hand-off (screen list, gaps, questions)

## Screen list with tags (22 files in 02_SCREENS/)

| Screen | Tag |
|---|---|
| splash | REAL (code-proven; not shot — 850ms) |
| shell_chrome (header+dock) | REAL (walked) |
| spark | REAL (real provider; mock demo twin-only) |
| spark_attach_picker | REAL (walked) |
| files | REAL (walked; root listing not shot — personal names) |
| files_preview | REAL (walked) |
| files_row_menu | REAL (code; sheet behaviour G4-proven) |
| files_dest_conflict_sheets (+transfer card) | REAL (code; G3 seeded captures in repo history) |
| files_trash | REAL (walked) |
| library | REAL (walked + seeded captures) |
| library_item_detail | REAL (CAP-library-detail) |
| library_settings | REAL (CAP) |
| library_composer | REAL (walked) |
| library_search | REAL (walked) |
| library_move_sheet | REAL (code) |
| library_share_sheet | REAL (E4a device evidence in history; needs OS share to re-shoot) |
| settings_providers_list | REAL (CAP; test-fixture provider visible) |
| provider_add | REAL (preset+custom; walked form) |
| provider_detail | REAL (CAP; mic chip = disabled stub) |
| brain_inspector | REAL (CAP; consent toggle real) |
| brain_record (+delete confirm) | REAL (CAP) |
| build_soon | MOCK-by-design (honest placeholder) |

Not reachable / not shot on device (code-proven, flagged in INDEX):
splash timing; zero-provider first-run states (device had a test
provider); real-key validate success; budget-cap refusal; offline
states; failed-fetch classes beyond seeded; copy/conflict sheets live;
light themes. No EI_CAPTURE deterministic build exists (PLANNED) —
captures are seeded-twin protocol, documented in screenshots/INDEX.md.

## Completeness checks (recorded in evidence/LEDGER.md AT-004…AT-009)

1. **Route/table cross-check:** route table = shell TABS (files/spark/
   library/build) + settings views (list/add/detail/brain/record/
   delete-confirm/provider-confirm) + 9 sheets/panels enumerated above.
   Device walk tapped all 4 dock tabs, gear, add-provider (+custom kind
   switch), brain list/record/delete-confirm, library
   search/settings/composer/move/attach, files folders/preview/trash.
   Unreachable on device state: zero-provider first-run, splash,
   share-intent sheet, budget refusal, offline — all code-proven and
   marked as such. **Every reachable screen/sheet has an entry.**
2. **CONTROLS + actions:** every `.ei-btn*`/`.ei-file-op`/`.ei-lib-op`/
   `.ei-crumb`/`.ei-icon-btn`/dock/chip class in docs/design/CONTROLS.md
   and all 71 `data-testid`s in code now appear in atlas tables
   (appendix in 03_COMPONENTS.md; verified missing=0 by script).
3. **Fresh-eyes 20 questions** (answered from atlas alone; gaps fixed in
   text or listed under UNKNOWN below): ① write rejected? → J6/spark
   (workspace unchanged; siblings stranded — flagged). ② where's my
   memory? → Settings→brain (buried — flagged). ③ raise budget cap? →
   nowhere (dead end J12 — flagged #2 problem). ④ edit provider URL
   later? → no screen (04_DATA). ⑤ rename/delete Library folder? → no
   UI (UNKNOWN). ⑥ open saved page in browser/full reader? → none;
   excerpt only (detail Known). ⑦ undo file delete? → trash restore
   (files_trash). ⑧ purge undo? → impossible, said plainly. ⑨ export
   everything? → per-subsystem snapshots only (J14). ⑩ first step,
   folder or provider? → provider hint on Spark; folder only asked in
   Files (J1 confusion flagged). ⑪ advanced chips on? → unreachable
   (J15). ⑫ grant traces consent? → no UI (spark Known). ⑬ confirm a
   proposed memory? → no UI entry (brain_inspector Known). ⑭ change
   default model? → provider detail ● (documented). ⑮ which folder
   does a share land in? → last-used (documented). ⑯ offline ask? →
   error strip, nothing sent (J4). ⑰ token usage view? → none (04).
   ⑱ landscape? → same column (07). ⑲ voice? → stub chip only (06).
   ⑳ evolution approve/revert? → does not exist (J11 — biggest gap).
4. **Secrets scan:** regex over docs/ei/atlas/ — no `sk-` keys (only
   false hit "ta**sk-stripped**"), no IPv4, no device serials, no
   bearer tokens. Personal file names excluded by capturing Files
   inside ei-home only. Generic sample values only ("Documents" root
   name, example domains, seeded demo brain records, test-fixture
   provider name `fake-miderr`).

## Gaps / UNKNOWN (designer questions, not guesses)

- Provider **edit** (name/URL after creation): no screen — UNKNOWN intended.
- Library folder **rename/delete**, item **open-in-browser/reader**: absent.
- **Traces viewer** + consent grant UI: absent (recorder exists).
- **Memory creation/confirmation** entry point in-app: absent.
- Evolution/activity-feed **placement**: open decision (below).
- **Canopy**: folder exists; purpose/screen UNKNOWN.
- TalkBack spoken forms, snack auto-dismiss timing, sheet reduced-motion:
  unspecified in code — designer must propose + verify.
- Kind-switch field-overwrite behaviour in add-provider: inferred from
  code, not walk-verified (flagged in provider_add.md).

## Questions for the owner (≤10, with recommendations)

1. **Activity feed home?** → Recommend: panel from Spark header area
   (not a 5th dock tab; dock stays 4). Alternative: its own tab.
2. **Canopy: build, drop, or keep folder-only hidden?** → Recommend
   drop from nav until a screen spec exists; ask before designing.
3. **Advanced toggle:** add a Settings switch (recommended) or delete
   the gate and always show chips? → Recommend visible switch, off default.
4. **Budget caps UI placement + defaults?** → Recommend Settings →
   Providers global section, default 0 = unlimited kept, calm warnings.
5. **Promote Brain out of Settings?** → Recommend a header-adjacent
   entry (e.g. Spark "memory" link) after redesign; keep Settings copy.
6. **Publish risk tiers as "everything needs approval"** (today's truth)
   or design higher auto tiers now? → Recommend publish today's truth;
   auto tiers only with owner-approved rule list.
7. **Skeptic reviewer:** show dissent on plan card before any engine
   work (design-only)? → Recommend yes, as PLANNED surface.
8. **Voice scope v1:** mic input in Spark composer only? → Recommend yes.
9. **Library reading:** excerpt+link enough, or in-app reader? →
   Recommend excerpt + "open original" button first; reader later.
10. **Splash:** keep 850ms brand hold or shorten/skip on warm opens? →
    Recommend ≤400ms + skip on relaunch within a day.
