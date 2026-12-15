# EI blueprint — audit-first inventory (read-only, 2026-12-15)

Scope: app source at HEAD `409bee6` (working tree clean except this file).
Method: source audit only; every factual claim cites `path:line`. Opinions
live in Parts 2–4 only. No code was changed for this report.

## Part 1 — Inventory (facts only)

### 1A. Screen / page map

Routing is hash-based (`src/main.ts:19-24`): `#/<tab>` → TabId, default
`home`. `render()` (`src/main.ts:28-45`) rebuilds the whole shell DOM per
navigation: header + screen + dock, then mounts imperative screens.

| Route / surface | Mount / render (file:line) | Components rendered |
|---|---|---|
| `#/home` (default) | `renderScreen` → `homeScreen()` (`src/ui/shell.ts:65,91`) | Static hero: wordmark (identity), tagline, capability list, E4b note, build stamp `.ei-stamp` (`shell.ts` homeScreen body), chips placeholders |
| `#/spark` | skeleton `renderScreen` (`shell.ts:91-103`) + `mountSpark()` (`src/ui/spark.ts:444`) | Composer (mode segmented control, attachments, task textarea, run button), chips row, status line, messages, plan card (`spark.ts:162`), write diffs (`spark.ts:180`), DoD checklist (`spark.ts:208`), first-run notice slot |
| `#/files` | skeleton + `mountFiles()` (`src/ui/files.ts:563`) | Crumbs (`files.ts:82`), root breadth warning (`files.ts:93`), entries list (`files.ts:107`), transfer panel (`files.ts:127`), trash (`files.ts:152`), file sheet/preview (`files.ts:179`), summary + error slots |
| `#/library` | skeleton + `mountLibrary()` (`src/ui/library.ts:800`) | List page (`library.ts:319` render), cards (`library.ts:143`), chips/folders (`library.ts:170`), selection bar (`library.ts:197`), move picker (`library.ts:209`), item detail (`library.ts:223`), library settings (`library.ts:255`), composer (`library.ts:294`), undo snackbar (`library.ts:311`), share sheets (`library.ts:345` renderOverlay) |
| `#/build` | `renderScreen` placeholder (`shell.ts:91-103`) | Static "not built" placeholder text (no mount) |
| Settings sheet (any tab) | `openSettings()` (`src/ui/settings.ts:484`), root `settings.ts:227` | Views: list (`settings.ts:97`), add (`settings.ts:126`), detail (`settings.ts:152`), confirm-delete (`settings.ts:195`); brain sub-view (`settings.ts` data-view="brain") |
| Brain inspector (settings sub-view) | `renderBrain()` (`src/ui/brain.ts:32`) | Counts (`brain.ts:32`), record detail (`brain.ts:74`), delete confirm (`brain.ts:90`), consent control (`brain.ts:137`) — reached via `[data-view="brain"]` inside settings |
| Library item detail | `openLibraryItem(id)` (`library.ts:95`) → `renderOpenItem` (`library.ts:223`) | Overlay panel over library list |
| Share intake sheets | `renderOverlay` (`library.ts:345`), snack (`library.ts:359`), sheet (`library.ts:365`) | Transient overlays driven by `ShareState` (`library.ts:47`) |
| Splash | `showSplash()` (`src/main.ts` ~57) | `.ei-splash-inner` logo, auto-dismiss ~900ms |

Shell chrome on every tab: `renderHeader` (`shell.ts:44`, wordmark + title +
model/provider chips + settings gear), `renderDock` (`shell.ts:38`, 5 tabs:
home/files/spark/library/build — `shell.ts:6` TABS).

### 1B. Component inventory

Components are string-template functions (no framework, no props objects);
state is module-level (see 1D). "Props" = function arguments actually taken.

| Component | File:line | Inputs | Variants / states | Reused where |
|---|---|---|---|---|
| `renderHeader(title)` | `shell.ts:44` | title: string | — | every render (`main.ts:33`) |
| `renderDock(active)` / `dockItem` | `shell.ts:38,23` | active TabId | active / inactive; spark gets `is-spark` class always | every render |
| `homeScreen()` | `shell.ts:65` | none | static | home tab only |
| `renderScreen(tab)` | `shell.ts:91` | TabId | home string / skeletons for files/spark/library / build placeholder | every render |
| `render()` (spark) | `spark.ts:267` | module state | busy, mode ask/build, first-run notice vs empty-run note | spark tab (re-rendered per action) |
| `renderPlan(state)` | `spark.ts:162` | RunState | awaiting / approved / rejected styling via state | spark only |
| `renderWrite(w)` | `spark.ts:180` | one write | diff lines add/del/context; approve/reject buttons | spark writes list |
| `renderDod(state)` | `spark.ts:208` | RunState | — | spark only |
| `renderAttachments()` | `spark.ts:239` | module `attachments[]` | empty → empty string | spark composer |
| `render()` (library) | `library.ts:319` | UiState (`library.ts:56`) | panel: list/detail(settings tier)/composer/share overlays | library tab |
| `renderCard(it)` | `library.ts:143` | LibraryItem | status classes via `statusClass` (`library.ts:126`) | list |
| `renderOpenItem` | `library.ts:223` | open item | failed: retry/save-as-metadata branches | item detail |
| `render()` (files) | `files.ts:233` | module vars (`files.ts:22-54`) | sheet variants: preview/transfer/trash/confirm | files tab |
| `render()` (settings) | `settings.ts:204` | State (`settings.ts:44`) | view: list/add/detail/confirm | settings sheet |
| `renderBrain*` | `brain.ts:32,74,90` | brain store snapshot | counts/record/delete-confirm | settings brain sub-view |
| `badge(cap, source)` | `settings.ts:92` | capability + source string | text/image/stt × sources | settings provider detail |
| `statusChip(record)` | `brain.ts:27` | BrainRecord | by record status | brain lists |

Duplication facts: five near-identical escape helpers — `esc` in
`brain.ts:16`, `files.ts:56`, `library.ts:18`, `settings.ts:69`, and
`escapeHtml` in `spark.ts:438` (same replace map). `shell.ts` has none
(interpolates only static strings + build stamp constants). `humanTime`
(`library.ts:22`) vs files `human()` (`files.ts:60`) are separate formatters.

### 1C. Design tokens

Token definitions: `src/styles/tokens.css:7-46` (only theme block; no
`data-theme` variants exist yet despite the comment at `tokens.css:2-3`).

| Token | Value (`tokens.css`) | Notes |
|---|---|---|
| `--ei-bg` | `#000000` (`:8`) | identical to `--ei-bg-sunken` (`:10`) and `--ei-accent-ink` (`:20`) |
| `--ei-bg-raised` | `#0a0a0a` (`:9`) | |
| `--ei-surface` / `-hover` | `#111111` / `#171717` (`:11-12`) | |
| `--ei-line` / `--ei-line-strong` | `#232323` / `#3a3a3a` (`:13-14`) | raw `#22301f` borders also used (`agent.css:489`, `app.css:115`) |
| `--ei-fg` / `-muted` / `-faint` | `#ededed` / `#a6a6a6` / `#6f6f6f` (`:15-17`) | claimed ratios in comment `:4-5` |
| `--ei-accent` | `#e3b25c` (`:18`) | == `--ei-warn` (`:23`) — same value, different intent |
| `--ei-accent-dim` | `#8a6c34` (`:19`) | |
| `--ei-danger` | `#ff8a7a` (`:21`) | only semantic error colour |
| `--ei-ok` | `#8fd694` (`:22`) | |
| `--ei-warn` | `#e3b25c` (`:23`) | duplicates accent (see above) |
| `--ei-radius-s/m/l` | 6px / 12px / 20px (`:25-27`) | raw `999px` pill radius ×12 in component CSS |
| `--ei-font-ui` / `-mono` | system stacks (`:29-30`) | |
| `--ei-space-1..6` | 4/8/12/16/24/32px (`:32-37`) | raw 5px ×15, 13px ×16 (font sizes), 2/3/6/9/10/11/14/18px also raw |
| `--ei-dock-h` / `--ei-header-h` | 64px / 56px (`:39-40`) | |
| `--ei-safe-top/bottom` | env insets (`:42-53`) | `@supports` refinement present |

Drift (raw literals outside tokens.css — verified by scan):
- Hex: `agent.css:84` `#5a2a24`, `agent.css:156` `#0d1a0f`, `agent.css:160`
  `#1a0d0b`, `agent.css:489` + `app.css:115` `#22301f` (same value, two files).
- Overlays: `agent.css:341` `rgba(0,0,0,0.72)`, `agent.css:414` `rgba(0,0,0,0.78)`.
- Z-index (no tokens): 5 (`app.css:90`), 10 (`app.css:183`), 30 (`agent.css:340`,
  `library.css:207`), 40 (`agent.css:410`), 100 (`app.css:42`).
- Spacing/size raw counts (app+agent+library.css): 1px ×37, 13px ×16,
  5px ×15, 12px ×14, 999px ×12, 44px ×5 (touch targets below 48dp), 34px ×5.

### 1D. State & data flow

Persistence keys (localStorage unless noted): providers `ei-providers-v1`,
active `ei-active-provider-v1`, model cache `ei-model-cache-v1`
(`src/agent/providers/store.ts:74-76`); library `ei.library.v1`
(`src/library/store.ts:24`); brain `ei.brain.v1` (`src/brain/store.ts:23`) +
consent `ei.brain.consent` (`src/brain/instance.ts:11`); context flags
`ei.context.flags` (`src/context/flags.ts:12`, default off `:17`); app flags
`ei-flags-v1` (`src/core/config.ts:27`); run session `ei-session-v1`
(`src/agent/session.ts:3`); files root-ack `ei-root-ack:<uri>` (`src/ui/files.ts:20,67`).
Native-only: provider keys (Keystore via EiKeys prefs, never returned to JS —
`src/agent/providers/keys.ts` header), budget day counter/caps (EiKeys prefs,
`EiKeysPlugin` budget methods), workspace root (SAF uri in EiWorkspace),
library fetch job results (EiLibrary/WorkManager).

| State holder | Location | Written by | Read by | Persists |
|---|---|---|---|---|
| Provider records + active + model cache | `store.ts:74-76` (load/save `:121,133`) | Settings UI actions | Spark `createRunProvider` (`spark.ts:34`), chips (`settings.ts:453,471`) | localStorage |
| Library store (items/folders/index) | `src/library/store.ts` (key `:24`) | Runtime fetch/share/add/remove | Library UI, Spark library_search (`spark.ts` runLibrarySearch wiring) | localStorage (single JSON) |
| Brain store (event log → records) | `src/brain/store.ts:23`, consent `instance.ts:11` | Brain recorder (consent-gated, redacted — `store.ts` header) | Brain UI (`ui/brain.ts`), context runtime | localStorage |
| Context flags | `src/context/flags.ts:12,17` | config only; defaults `{v2:false, shadow:false}` | `shadowForRun` in runloop (`runloop.ts:9`) | localStorage |
| App flags | `src/core/config.ts:27,31,48` | config | shell/settings | localStorage |
| Run session | `src/agent/session.ts:19-27` | Spark persist callback | Spark restore (`spark.ts:141`) | localStorage (full RunState incl. task text) |
| Spark module state | `spark.ts:67-150` (run, mode, busy, attachments, nativeSeed…) | Spark actions | Spark render | partly (session) |
| Settings UI state | `settings.ts:44` State | Settings wire handlers | Settings render | no (in-memory) |
| Library UI state | `library.ts:56` UiState | Library actions/share | Library render | no |
| Files UI state | `files.ts:22-54` module vars | Files actions | Files render | no (except root-ack) |
| Traces | `src/agent/traces.ts:93-104` (enabled iff consent granted) | Run loop events | Brain/debug views | via brain store when granted |
| Budget counters | EiKeys native prefs (V3) | RealProvider.record → governor (`budget.ts`) | governor check + native preflight | native prefs |

Notify/subscribe: **none of the stores expose subscribe/notify** (verified:
no `subscribe`/`onChange` in `library/store.ts`, `library/runtime.ts`,
`brain/store.ts`; only native `EiShare.addListener` at `runtime.ts:154`).
UI updates by manual `render()` after actions; background library fetch
results surface on visibility/share-timer drains (`library.ts:473`).
Flow: Settings → store → chips/spark; Share intent → runtime → library
store → library UI render; Run → provider (mock or real) → runloop →
workspace (memory snapshot) → flush → EiWorkspace files.

### 1E. Wiring audit (reachability from shell)

Reachable from `main.ts` (imports `:6-14`): shell, spark, files, library,
settings, identity/wordmark, brain/debug + library/debug + provider debug
(all EI_DEBUG-gated inside), config. Indirectly reachable: agent runloop,
workspace (memory + native), providers registry/store/validate/keys/real/
budget/mock (mock via spark EI_DEBUG branch), library runtime/store/
pipeline/fetchguard/parse/bm25/tools/composer/canonical, brain
store/instance/dna/snapshot/gate/retrieve, context runtime→shadow→assembler,
workspace native/rootguard/transfer, agent diff/dod/modes/pathscope/writegate.

**Orphans (proven unreachable from the shell):**

| Module | Evidence | Reachable only via |
|---|---|---|
| `src/catalogue/catalogue.ts` (+ snapshot.json 2.4MB) | 0 importers in src (grep `from '.*catalogue'` = 0) | tests (`tests/catalogue.test.ts`) |
| `src/agent/providers/requests.ts` | 0 importers in src | nothing (superseded by `real.ts`) |
| `src/brain/graph.ts` | no src importer (grep `from './graph'` empty) | tests (`tests/brain-graph-dna.test.ts`) |
| `src/brain/eval.ts`, `future.ts`, `seed.ts`, `holdout.ts` | import each other; no app entry imports them (`eval.ts:12-13`) | tests/eval harness |
| `src/context/assembler.ts` | only via `shadow.ts:11` → runtime → runloop (flags off) | wired but inert (default) |

Debug-only-by-design (not orphans): `providers/debug.ts`, `brain/debug.ts`,
`library/debug.ts` (side-effect imports `main.ts:12-14`, EI_DEBUG bodies);
`EiWorkspace.debugSimulateUnavailable` (native, twin-only).

## Part 2 — Health assessment (ranked)

Order: runtime bugs → security → reliability → dead code → UX inconsistency
→ performance → data integrity. Format: evidence · blast radius · minimal fix.

1. **RUNTIME — Spark flush writes stale in-memory files into the native
   root.** Evidence: `MemoryWorkspace` singleton lives at module level
   (`spark.ts:21` pre-V3 line; instance persists across renders) while
   `nativeSeed` resets every preload (`spark.ts:67-70`); flush writes any
   snapshot entry differing from seed (`spark.ts:98` flushNativeWorkspace).
   A file created in a previous session's memory (native root absent then)
   flushes as "new" next run. · Blast: unexpected files appear in the real
   workspace root. · Minimal fix: clear/rebuild the in-memory workspace per
   run, or track session-owned files and flush only those.
2. **RUNTIME — Run reads miss nested/sub-256KB-truncated files.**
   Evidence: preload lists top level only, skips dirs, caps total at
   256KB (`spark.ts:70-96`). Verification inside a run can pass/fail on an
   incomplete picture. · Blast: wrong verify outcomes on real trees.
   · Minimal fix: label snapshot scope in run UI + raise/widen preload
   deliberately (folder-scoped preload) — needs decision, see Part 4.
3. **SECURITY — Full run session persisted unredacted.** Evidence:
   `saveSession` writes the entire RunState (task text, messages, writes)
   to localStorage (`session.ts:3,19-27`), unlike brain records (redacted,
   `brain/store.ts` header) and traces (secret-key scrub, `traces.ts:33`).
   · Blast: anything typed into a task (incl. accidental secrets) persists
   in WebView storage. · Minimal fix: redact via traces.redact before save
   and/or expire sessions; keep task text out of persistence.
4. **SECURITY — brain/library/provider-record stores are plaintext
   localStorage.** Evidence: keys `ei.brain.v1` (`brain/store.ts:23`),
   `ei.library.v1` (`library/store.ts:24`), `ei-providers-v1`
   (`store.ts:74`). Keys themselves are safe (native Keystore, never
   returned — `keys.ts` header). · Blast: memory text/excerpts/record
   metadata exposed to any WebView-origin compromise. · Minimal fix:
   accept-and-document, or move stores to native-encrypted storage (big).
5. **SECURITY — XSS surface is discipline, not structure.** Evidence:
   all screens render via `innerHTML` template strings (`main.ts:31`,
   `spark.ts:278`, `library.ts:322`, `files.ts:236`, `settings.ts:227`)
   with five duplicated local escapers (1B) and none in `shell.ts`.
   · Blast: one unescaped interpolation (e.g. a crafted filename/page
   title) executes in a WebView that can call native bridges.
   · Minimal fix: single shared `esc()` in core + lint rule banning
   unescaped `${}` in UI templates (see Part 3 P1).
6. **RELIABILITY — No store subscribe/notify; background updates surface
   late.** Evidence: 1D (no subscribe anywhere); library results drain on
   visibility/timers (`library.ts:473,489`). · Blast: pending/fetching
   states linger; users see stale screens after actions elsewhere.
   · Minimal fix: add subscribe to the three stores (UI_PORTS_SPEC) —
   mechanical, behavior-preserving.
7. **RELIABILITY — Shadow context assembles on every run despite being
   off.** Evidence: `shadowForRun` called unconditionally
   (`runloop.ts` start, flags default off `flags.ts:17`). · Blast: wasted
   work per run; future flag flip changes sent prompts silently.
   · Minimal fix: gate assembly behind the shadow flag.
8. **DEAD CODE — `providers/requests.ts` fully orphaned** (0 importers,
   1E) and its header still claims completions are unwired — now false
   (`real.ts` exists). · Blast: audit confusion. · Minimal fix: delete
   file + update docs referencing it.
9. **DEAD CODE — test-harness brain modules live in `src/`**
   (`graph.ts`, `eval.ts`, `future.ts`, `seed.ts`, `holdout.ts`; 1E).
   Tree-shaken from the bundle, but they read as app capability.
   · Minimal fix: move to `tests/` fixtures or mark header DO-NOT-SHIP.
10. **DEAD CODE — catalogue module unwired** (0 importers; 2.4MB snapshot).
    By design (V4: no UI yet) but currently pure dead weight in repo.
    · Minimal fix: none urgent; wire when provider UI lands or keep with
    an explicit "pending UI" note in catalogue.ts header.
11. **UX INCONSISTENCY — warning == accent.** `--ei-warn` = `--ei-accent`
    = `#e3b25c` (`tokens.css:18,23`). · Blast: warnings indistinguishable
    from brand/active states. · Minimal fix: distinct harmonised warn
    token (palette decision, Part 4).
12. **UX INCONSISTENCY — 44px targets.** Raw `44px` ×5 in component CSS
    (1C) vs 48dp requirement (REQUIREMENTS #7). · Blast: mis-taps.
    · Minimal fix: tokenise to ≥48dp during skin/token pass.
13. **UX INCONSISTENCY — three overlay idioms.** Settings sheet
    (`settings.ts:227`), library sheets (`library.ts:345`), files sheet
    (`files.ts:179`) each hand-roll backdrop/close/focus. · Blast: back-
    button/focus/scroll-lock drift between screens. · Minimal fix: one
    sheet primitive (Part 3 P8; needs design decision).
14. **PERFORMANCE — full innerHTML re-render per action** in settings/
    library/spark/files (`render()` functions, 1B). Fine at current
    scales; Files lists and library lists will jank as they grow.
    · Minimal fix: keyed row reuse later; subscribe (finding 6) first.
15. **PERFORMANCE — sequential preload awaits** (`spark.ts` preload loop
    awaits list → per-file readText serially). · Blast: slow run start on
    many-file roots. · Minimal fix: bounded-parallel reads.
16. **DATA INTEGRITY — single-JSON localStorage stores risk quota
    failure.** Evidence: whole library/brain JSON in one key
    (`library/store.ts:36-44` shim; brain same pattern). localStorage
    (~5MB); a `setItem` quota throw is not visibly handled in the
    shim paths audited. · Blast: silent save loss / broken adds at scale.
    · Minimal fix: quota guard + chunked keys or native file storage.
17. **DATA INTEGRITY — token drift already present** (1C): six raw hex
    sites, two overlay rgba values, six untokenised z-index values,
    off-scale spacing (5px/13px). · Blast: skin work amplifies drift.
    · Minimal fix: tokenise pass (Part 3 P3) before theming.

## Part 3 — Improvement proposals (proposals only, nothing approved)

Ranked by user-facing impact. Flags: **Touches screens / tokens / wiring**
each explicit. Cost/risk: S/M/L + risk note.

| # | Proposal | User impact | Touches screens? | Touches tokens? | Touches wiring? | Cost | Risk |
|---|---|---|---|---|---|---|---|
| P1 | Single shared escaper + template-escaping lint | Security confidence (invisible until it matters) | No (same output) | No | Yes (core util) | S | Low |
| P2 | Fix cross-session flush pollution (finding 1) | Correctness of Files after runs | No | No | Yes (spark) | S | Low–Med (flush semantics) |
| P3 | Tokenise drift: raw hex/rgba/z-index/44px→48dp; distinct warn token | Visual consistency groundwork | No (values preserved except warn/targets) | **Yes** | No | M | Low (pixel-diff guard) |
| P4 | Store subscribe/notify (UI_PORTS_SPEC) | Freshness everywhere | Via ports only | No | **Yes** | M | Med (render loops) |
| P5 | Prune/quarantine orphans: delete requests.ts; move test-only brain modules out of src; annotate catalogue | Maintainability (developer-facing) | No | No | Yes | S | Low |
| P6 | Session persistence: redact + expire (finding 3) | Privacy | No | No | Yes (session) | S | Low |
| P7 | Library/brain storage quota guard + chunking | Reliability at scale | No | No | Yes (stores) | M | Med (migration) |
| P8 | One sheet primitive (backdrop/back/focus) for settings/library/files | Consistency, back-button correctness | **Yes** | No | Yes | M | Med (interaction regressions) |
| P9 | Parallel/bounded preload + folder-scoped snapshot | Run start latency + verify accuracy | No | No | Yes (spark) | M | Med |
| P10 | Gate shadow assembly on its flag (finding 7) | Perf + future safety | No | No | Yes (runloop) | S | Low |

## Part 4 — Skin-readiness verdict

**Not ready.** The base is mapped (Part 1) and largely coherent, but the
following must be fixed/frozen/decided before theming, so the skin lands on
a consistent, fully-wired base:

- [ ] **Fix or explicitly accept finding 1** (flush pollution) — data-
  integrity bug in the exact path a skin would restyle.
- [ ] **Decide escaper standard** (P1): one escaper + lint, or accept ×5.
- [ ] **Decide orphan fates** (P5): delete requests.ts; quarantine
  test-only brain modules; catalogue wire-or-shelve note.
- [ ] **Freeze token intent**: warn≠accent decision; 48dp target token;
  z-index scale; 5px/13px raw values tokenised or blessed (P3).
- [ ] **Decide subscribe/notify** (P4/UI_PORTS): skin components should
  bind to ports, not closure state — decide before building skins on
  `render()`+module-state.
- [ ] **Decide overlay primitive** (P8) — three idioms today.
- [ ] **Freeze component interfaces**: current components take closure
  state, no props (1B). Decide view-model extraction vs skin-over-templates.
- [ ] **Capture goldens per state** (CAPTURE_MODE_SPEC) before restyling —
  current baselines are compromised (dirty build; settings.png captured
  the wrong screen; no brain baseline) per U0/D0-018 evidence.
- [ ] **Decide session/store persistence privacy posture** (findings 3, 4,
  16) — skin must not inherit silent data-loss at quota.
- [ ] **Confirm shadow/injection flags stay off** through the skin work
  (no behaviour change smuggled in with visuals).

## Part 1F — State matrix

One row per visually distinct state. "Code path" = the branch/function that
renders it. **FLAG** = state exists in code but has no dedicated markup/
styling (shares another state's presentation or has none).

| Screen | State | Code path (file:line) | Dedicated markup? |
|---|---|---|---|
| Home | idle/populated (static hero) | `homeScreen()` `shell.ts:65` | n/a (static) |
| Home | chip: mock (twin) / no model (release) | `updateModelChip` `settings.ts:471-477` | text swap only — **FLAG**: no distinct styling per chip state |
| Home | loading / empty / error / denied / busy / first-run | — (none) | **FLAG**: no such states exist; home cannot fail or load |
| Spark | idle, no run (twin note) | `render()` empty-run `ei-note` `spark.ts:217` area | yes |
| Spark | first-run, no provider (release) | `firstRunNotice` `data-testid="first-run-note"` (`spark.ts` render) | yes (generic note class) |
| Spark | busy / in-progress | `busy` flag (`spark.ts:130`); run button `disabled` + "running…" (`spark.ts` render) | **FLAG**: no skeleton/spinner; only disabled button |
| Spark | running (plan phase) | `statusClass` returns `''` (`spark.ts:156-160`) | **FLAG**: running phase has no status styling |
| Spark | awaiting plan / write | `statusClass` → `is-wait` (`spark.ts:156-160`) | yes |
| Spark | done / rejected | `statusClass` → `is-muted` (`spark.ts:156-160`) | yes |
| Spark | populated (messages+plan+writes+DoD) | `renderPlan` `:162`, `renderWrite` `:180`, `renderDod` `:208` | yes |
| Spark | error (throw) | catch prepends `div.ei-status.is-err` (`spark.ts` act catch) | **FLAG**: ad-hoc DOM prepend, not part of render template; lost on re-render |
| Spark | budget-reached | governor verdict → `firstRunNotice` budget text (act run branch) | yes (same note markup as first-run) |
| Spark | ask vs build mode | segmented `is-active` (`spark.ts` render modeButtons) | yes |
| Files | no root selected (empty/first-run) | `!root.selected` → `.ei-empty` choose-root (`files.ts` render) | yes |
| Files | denied/broad root warning | `renderRootWarning` (`files.ts:93`) + ack flow `isAcked/ackRoot` (`files.ts:64-80`) | yes |
| Files | broad root acknowledged | `ei-status is-warn` `root-broad-ack` (render) | yes |
| Files | populated | `renderEntries` (`files.ts:107`) | yes |
| Files | empty folder | `renderEntries` length check → `ei-note` "This folder is empty." (`files.ts:108`) | yes |
| Files | loading refreshing | `loaded`/`busy` vars (`files.ts:29-30`); buttons disabled via `busy` | **FLAG**: no list skeleton; prior entries just stay |
| Files | busy (transfer/copy) | `renderTransfer` (`files.ts:127`) + busy disables | yes (panel) |
| Files | error | `ei-status is-err` `files-error` (render `${error ? …}`) | yes |
| Files | preview open | `preview` → `file-preview` card (render) | yes |
| Library | empty (no items in scope) | `renderList` length check → `library-empty` note (`library.ts:181-183`) | yes |
| Library | populated (grouped Today/Yesterday/Earlier) | `renderList` groups (`library.ts:184-195`) | yes |
| Library | pending/fetching | dot `is-fetching` + label "waiting to fetch"/"fetching" (`library.ts:108-126,154`) | **FLAG**: dot+text only, no spinner/progress markup |
| Library | failed (+retry scheduled / TLS) | `ei-lib-failed-note` text (`library.ts` renderCard) | text only — **FLAG**: no distinct failed panel styling in list |
| Library | private / metadata-only | dot classes `is-private`/`is-meta` (`library.ts:126-128`) | dot only |
| Library | detail: failed w/ retry actions | `renderOpenItem` (`library.ts:223`) | yes |
| Library | search open | `searchOpen` → `#lib-search` focus (`library.ts:509`) | yes |
| Library | selection mode | `renderSelectionBar` (`library.ts:197`) | yes |
| Library | composer open | `composerOpen` (`library.ts:294` renderComposer) | yes |
| Library | share snack (auto-dismiss) | `renderOverlay` snack branch + timer (`library.ts:359,418`) | yes |
| Library | share sheet | `renderOverlay` sheet branch (`library.ts:365`) | yes |
| Library | undo available | `renderUndo` (`library.ts:311`) | yes |
| Build | placeholder (only state) | `renderScreen` build branch (`shell.ts:91-103`) | n/a — **FLAG**: no loading/empty/error variants by design |
| Settings | list empty (no providers) | `renderList` length check → `ei-note` (`settings.ts` renderList) | yes |
| Settings | list populated | `renderList` rows (`settings.ts:97`) | yes |
| Settings | add form | `renderAdd` (`settings.ts:126`) | yes |
| Settings | detail + verdict | `renderDetail` (`settings.ts:152`); verdict slot (`settings.ts:167`) | yes |
| Settings | confirm delete | `renderConfirm` (`settings.ts:195`) | yes |
| Settings | busy | `state.busy` → "working…" mono text in card head (`settings.ts:228`) | **FLAG**: text only, controls not systematically disabled |
| Settings | notice / error | `settings-notice` (`is-ok` only, renderList) | **FLAG**: notice styled ok-only; errors reuse verdict text slot |
| Brain | empty (no records) | `records.length === 0` → `brain-empty` (`brain.ts` renderBrain) | yes |
| Brain | corrupt store | `load.corruptReason` → `brain-corrupt` status | yes |
| Brain | consent unset/granted/denied | `brain-consent` chip (`brain.ts` renderBrain) | yes (chip `is-ok` when granted) |
| Brain | populated list | rows + `statusChip` (`brain.ts:27,32`) | yes |
| Brain | record detail / delete confirm | `renderBrainRecord` `:74`, `renderBrainDelete` `:90` | yes |
| Brain | notice (export/import result) | `brain-notice` `is-ok` (`brain.ts` renderBrain) | **FLAG**: ok-only styling (errors reuse it) |
| Brain | busy | `brainUi.busy` (`brain.ts:25`) | **FLAG**: no dedicated busy markup found in renderBrain |
| Overlays (all) | open / closed | class toggles (see 1H) | open styled; closed = display none/empty |
| Splash | visible → leaving → removed | `showSplash` add `is-leaving`, timeout remove (`main.ts:53,65`) | yes |

## Part 1G — Contrast computation

Method (WCAG 2.x): per channel `c` in [0,1]: `cl = c/12.92` if
`c ≤ 0.03928` else `((c+0.055)/1.055)^2.4`; luminance
`L = 0.2126·R + 0.7152·G + 0.0722·B`; ratio `(L1+0.05)/(L2+0.05)` (lighter
over darker). Verdicts: **AAA** ≥ 7.0 · **AA** ≥ 4.5 (normal text) ·
**AA-large** ≥ 3.0 (large text / UI components only) · **FAIL** < 3.0.
Computed 2026-12-15 from the token hex values in `tokens.css:8-23`.

Luminances: fg #ededed L=0.8469 · muted #a6a6a6 L=0.3813 · faint #6f6f6f
L=0.1590 · accent #e3b25c L=0.4894 · accent-dim #8a6c34 L=0.1638 · ok
#8fd694 L=0.5607 · danger #ff8a7a L=0.4084 · warn #e3b25c L=0.4894 ·
bg #000000 L=0.0000 · bg-raised #0a0a0a L=0.0030 · surface #111111 L=0.0056.

| Pair |-on `--ei-bg` #000 | on `--ei-bg-raised` #0a0a0a | on `--ei-surface` #111 | Worst case |
|---|---|---|---|---|
| `--ei-fg` | 17.94 AAA | 16.91 AAA | 16.13 AAA | AAA |
| `--ei-fg-muted` | 8.63 AAA | 8.13 AAA | 7.76 AAA | AAA |
| `--ei-fg-faint` | 4.18 AA-large | 3.94 AA-large | 3.76 AA-large | **FAIL for normal text** |
| `--ei-accent` | 10.79 AAA | 10.17 AAA | 9.70 AAA | AAA |
| `--ei-accent-dim` | 4.28 AA-large | 4.03 AA-large | 3.84 AA-large | **FAIL for normal text** |
| `--ei-ok` | 12.21 AAA | 11.52 AAA | 10.98 AAA | AAA |
| `--ei-danger` | 9.17 AAA | 8.64 AAA | 8.24 AAA | AAA |
| `--ei-warn` | 10.79 AAA | 10.17 AAA | 9.70 AAA | AAA (= accent) |

Worked examples (math shown):
- fg on bg: (0.8469+0.05)/(0.0000+0.05) = 0.8969/0.05 = **17.94 AAA**.
- faint on surface: (0.1590+0.05)/(0.0056+0.05) = 0.2090/0.0556 = **3.76 FAIL(AA-normal)**.
- accent-dim on bg-raised: (0.1638+0.05)/(0.0030+0.05) = 0.2138/0.0530 = **4.03 AA-large**.

Documentation drift: the comment at `tokens.css:4-5` claims fg 17.8:1
(actual 17.94), accent 9.9:1 (actual 10.79), muted 9.2:1 (actual 8.63) —
all three claimed ratios are wrong (two understated, muted overstated);
the "All AA or better" claim is false for faint/accent-dim at normal size.

Raw literals from 1C drift (primary usage ratio):
| Literal | Site | Primary usage | Ratio (math) | Verdict |
|---|---|---|---|---|
| `#5a2a24` | `agent.css:84` border-color | border vs bg: (L≈0.0395+0.05)/0.05 = **1.79** | FAIL non-text (decorative border) |
| `#0d1a0f` | `agent.css:156` background | fg #ededed on it: **15.31**; vs bg **1.17** | text AAA; surface separation FAIL |
| `#1a0d0b` | `agent.css:160` background | fg on it **16.21**; vs bg **1.11** | text AAA; separation FAIL |
| `#22301f` | `agent.css:489`, `app.css:115` border-color | vs bg **1.51**; fg on it **11.87** | border FAIL non-text |
| `rgba(0,0,0,0.72)` | `agent.css:341` sheet-wrap bg | composited over surface = #050505: fg on it **17.41**; overlay-vs-surface **1.08** | text AAA; backdrop separation ~none |
| `rgba(0,0,0,0.78)` | `agent.css:414` settings wrap bg | over surface = #040404: fg **17.51**; vs surface **1.09** | text AAA; separation ~none |

(Luminances: #5a2a24 L≈0.0397 → (0.0397+0.05)/0.05 = 1.79 vs #000.)

## Part 1H — Overlay interaction audit

Three idioms exist: (A) settings sheet — persistent body-level host div
toggled by class (`settings.ts:81-92` root(), `openSettings` `:484`,
`closeSettings` `:493`); (B) library sheets — body-level `#ei-library-overlay`
rebuilt per render (`library.ts:345-352`) + inline panels; (C) files sheet —
inline in the files mount via `renderSheet()` (`files.ts:179,233`).

| Behaviour | A. Settings (`ui/settings.ts`, `agent.css:407-424`) | B. Library sheets (`ui/library.ts`, `agent.css:337-360`) | C. Files sheet (`ui/files.ts`, `agent.css:337-360`) |
|---|---|---|---|
| Backdrop | Own wrap: fixed inset 0, rgba(0,0,0,0.78), z-40 (`agent.css:407-415`); sheet `.ei-settings` inside | Shared `.ei-sheet-wrap`: fixed inset 0, rgba(0,0,0,0.72), z-30 (`agent.css:337-345`) | Same `.ei-sheet-wrap` (z-30) rendered inline (`files.ts:233` render incl. `${renderSheet()}`) |
| Backdrop-click to close | **No** — no click listener on wrap; close only via `[data-close]` buttons (`settings.ts:242` wire) | **No** — only Done/Undo wired (`library.ts` renderOverlay tail); wrap click unhandled | **No** — only in-sheet action buttons (`data-action` via `act`, `files.ts` render) |
| Hardware/software back | **None anywhere**: no `popstate`/back handling in any UI file (grep empty) → Android back falls through to WebView/app exit, sheet state lost | Same (none) | Same (none) |
| Escape key | None (no keydown handler in `src/ui/*`) | None | None |
| Focus trap | None. Focus moves: model-search input only (`settings.ts:320`) | None. Focus: library search (`library.ts:509,721`), composer input (`library.ts:536`); share take-input not auto-focused in renderOverlay | None. No `.focus()` calls in `files.ts` |
| Focus restoration | None — `closeSettings` clears innerHTML (`settings.ts:493-497`), focus lost to body | None — `closeShare` clears overlay timers/content (`library.ts:404`) | None — sheet state nulled (`files.ts:37` sheet var) |
| Scroll-lock | None: no body overflow lock; sheet itself scrolls (`agent.css:351` overflow auto) | None (same `.ei-sheet`) | None (same `.ei-sheet`) |
| Close affordances | Per-view close buttons (`data-close`, e.g. `settings.ts:121`); gear re-opens/resets to list view (`openSettings` sets view=list `:486`) | Done button + Undo; **auto-dismiss timers** (snack `library.ts:418`, sheet timer `library.ts:456`) — only idiom with timed close | Cancel/confirm buttons per sheet kind (dest/conflict/confirm, `files.ts:179-231`) |
| Stacking | z-40 above library/files sheets (z-30) — settings always wins | z-30 | z-30 (same) |

Divergences summary: three separately-built hosts (persistent div vs
body-appended overlay root vs inline), two z-index tiers (40 vs 30), only
library auto-dismisses, none traps focus/restores focus/locks scroll/
honours back or Escape. A skin must first pick ONE overlay idiom
(Part 3 P8) — theming three idioms triples the work and preserves the
back-button hole in all of them.

## Part 1I — Motion inventory (G2 item 8, read-only)

Complete `transition`/`animation`/`@keyframes`/`prefers-reduced-motion`
inventory across `src/styles/` (grep-verified, 2026-12-15):

| # | Site | Selector / keyframes | Values | Reduced-motion guarded? |
|---|---|---|---|---|
| 1 | `agent.css:333` | `.ei-progress-bar` transition | `width 160ms linear` | **No** |
| 2 | `app.css:46` | `.ei-splash` transition | `opacity 260ms ease` | **No** |
| 3 | `library.css:51` | `.ei-lib-card` transition | `transform 120ms ease, border-color 120ms ease` | **No** |
| 4 | `library.css:113` | `.ei-lib-dot.is-fetching` animation | `ei-pulse 1.1s ease-in-out infinite` | **Yes** — `@media (prefers-reduced-motion: reduce)` sets `animation: none` (`library.css:131-132`) |
| 5 | `library.css:127` | `@keyframes ei-pulse` | opacity 1 → 0.25 → 1 | via #4 guard |

Summary: exactly one `prefers-reduced-motion` guard exists in the app,
covering only the fetching-dot pulse (#4/#5). The progress-bar width
transition (#1), splash fade (#2) and library-card transform (#3) run
unconditionally. No other motion (no parallax, no layout animations,
no `@keyframes` beyond ei-pulse) exists in `src/styles/`.


