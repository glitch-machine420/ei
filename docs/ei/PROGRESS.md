# ei — Progress

Weighted completion of the release candidate. Weights reflect build risk and the product
thesis, not line count. A phase is only counted when its gate passed **with evidence**;
`UNVERIFIED` items inside a passed phase still reduce the phase's own credit and are listed.

| Phase | Scope | Weight | Status | Credit |
|---|---|---|---|---|
| E0 | Foundation: specs, blueprint, decisions, evidence tooling, identity, Android shell | 10% | GATE PASSED | 10% |
| E1 | Agent core: providers, run loop, modes, plan, write gate, DoD, traces | 18% | GATE PASSED (E1b closed the provider gaps; no real provider key yet) | 17% |
| E2 | Workspace: root selection, scoped files, file manager, ei-home | 12% | GATE PASSED (E2b closed the gaps; USB hardware UNVERIFIED) | 11% |
| E3 | Brain v1: memory, DNA, world graph, evidence gate, context assembler shadow | 14% | GATE PASSED (E3a + E3b); injection still off | 14% |
| E4 | Library (VOTS): share intake, parsing, BM25, citations | 10% | GATE PASSED (E4a + E4b); one UNVERIFIED live device fetch; sealed v1 burned by harness bug | 9% |
| D0 | Inserted: real-device HTTPS fix, design safety net (UI inventory, UI contract + facade, tokens/components; no visual change) | 0% | CLOSED (scope reduced per D-041: screen migration + tokens cancelled, replaced by Design Program; gate-d0-final passed C1/C2) | 0% |
| DP | Design Program: discovery (U0), mockups, new UI build, deterministic capture regression | 4% | IN PROGRESS (U0 complete; V-track transport/catalogue/specs done; mockups next, no UI code until approved; real-key device proof UNVERIFIED earns 0) | 0% |
| D1 | Design foundation: apply the chosen look | 6% | NOT STARTED | 0% |
| E5 | Build & preview: esbuild-wasm, sandbox, repair loop | 8% | NOT STARTED | 0% |
| E6 | Evolution engine: Think Tank, shadow tests, fitness, ledger, rollback | 11% | NOT STARTED | 0% |
| E7 | Canopy + shared brain across workspaces | 6% | NOT STARTED | 0% |
| E8 | Surfaces: Time Travel, Neural Constellation, themes, UI audit | 3% | NOT STARTED | 0% |
| E9 | Hardening + release candidate | 2% | NOT STARTED | 0% |
| **Total** | | **100%** | | **61%** |

## Gate log

| Gate | Date | Result | Evidence |
|---|---|---|---|
| gate-e0 | 2026-12-14 | PASS (1 process deviation, 4 UNVERIFIED) | E0-001…E0-014, `docs/ei/reports/E0_REPORT.md` |
| gate-e1 | 2026-12-14 | PASS (2 scope deviations, 4 UNVERIFIED) | E1-001…E1-016, `docs/ei/reports/E1_REPORT.md` |
| gate-e2 | 2026-12-14 | PASS internal; USB + move/copy UI UNVERIFIED | E2-001…E2-015, `docs/ei/reports/E2_REPORT.md` |
| gate-e2b | 2026-12-14 | PASS; E2 gaps closed, USB drive on hardware still UNVERIFIED | E2B-001…E2B-038, `docs/ei/reports/E2b_REPORT.md` |
| gate-e3a | 2026-12-15 | PASS; memory records, measures and proves itself on device; injection stays off; hold-out run more than once (declared) | E3-001…E3-012, `docs/ei/reports/E3a_REPORT.md` |
| gate-e3b | 2026-12-15 | PASS; shadow assembler proven byte-identical on 30 turns, 0.177 ms/turn, kill switch tested; R-CTX invariants SPEC-MISSING (minimal set defined, needs owner confirmation) | E3-013…E3-015, `docs/ei/reports/E3b_REPORT.md` |
| gate-e1b | 2026-12-14 | PASS; provider settings built and device-proven against a fake server, a key leak into logcat found and fixed, no real provider key used yet | E1B-001…E1B-018, `docs/ei/reports/E1b_REPORT.md` |
| gate-e4a | 2026-12-15 | PASS (E4a half); share intake, store, native fetch pipeline, Library page, snapshot and 36 red-team cases proven on device; live public fetch UNVERIFIED (OS TLS rejection), real browser share not automated | E4-001…E4-015, `docs/ei/reports/E4a_REPORT.md` |
| gate-e4b | 2026-12-15 | PASS; BM25 library_search read-only + untrusted wrap, citation gate, composer scoping/attachments, 36 bridge/injection tests, device proof; retrieval tune n=18 / sealed v2 n=10 recall@3 1.000; future n=10 recall@3 1.000 precision@3 0.950; sealed v1 burned by harness bug (declared); injection/context.v2 remain OFF (n=10<30) | E4-016…E4-026, `docs/ei/reports/E4b_REPORT.md` |
| gate-d0-final | 2026-12-15 | PASS for C1+C2 scope (P1–P4 evidence); supersedes provisional gate-d0 (D-039). D0 phase credit stays 0% until P6 screen migrations + P7 tokens complete (no weight for unproven work) | D0-007…D0-014, `docs/ei/reports/D0_REPORT.md` |
| gate-u0 | 2026-12-15 | PASS (documents only): truth audit, competitive research, provider research (models.dev MIT verified), features/gaps; no UI code written | U0-001…U0-004, `docs/ei/design/*` |

## Phase detail

### E0 — Foundation (in progress)
- [x] Reference repo read; inherited specs copied to `docs/inherited/`
- [x] BLUEPRINT / DECISIONS / PROGRESS
- [x] Evidence runner + ledger
- [x] Identity: hand-built wordmark, icon, splash, pitch-black tokens
- [x] Vite + TS + Capacitor shell with dock and honest placeholders
- [x] Clean-tree APK install + launch on Pixel 8a, stamp == HEAD
- [x] E0 report + PASTE_TO_CLAUDE

### E1b — Provider settings (closed)
- [x] Keys typeable only on the phone, Keystore-encrypted, never returned to the page
- [x] Native GET so the key is attached natively and never appears in a URL
- [x] Validation reads the model list only (no empty POST), with honest error classes
- [x] Live models with search, refresh, default pick, 30-minute cache, real header chip
- [x] Capability badges where `unknown` is never supported; the mic is gated
- [x] Canary scan clean in repo, dist, app data and logcat after fixing Capacitor's bridge log
- [ ] A real provider key validated against a real endpoint

### E2b — Workspace gaps (closed)
- [x] Broad-root warning with reasons, withheld list and a per-root confirmation (never blocks)
- [x] Copy/move UI: destination browser, conflict sheet, progress, cancel, summary
- [x] Folder trash with index, restore, purge behind a confirm and inside-trash verification
- [x] Pause on a missing drive (atomic temp + rename, temp deleted while paused), resume/cancel
- [x] Every test hook behind a compile-time flag, release bundle searched by a test
- [ ] Physical USB drive round trip and a real unplug (no drive attached)

### E3a — memory (gated 2026-12-15)
- [x] BRAIN_SPEC.md: envelope, append-only, supersede, provenance, redaction, consent, fail-open
- [x] Measurement harness written first; corpus from real history; sealed hold-out hashed
- [x] Tune recall@3 1.000, precision@3 0.759, wrong-injection 0.111, 83 tokens/turn
- [x] Hold-out recall@3 0.900, wrong-injection 0.000, 94 tokens/turn (one honest miss, h08)
- [x] Stores with migrations, consent gate and forget cascade; world graph; Project DNA
- [x] Evidence gate in promotion and in the Definition of Done
- [x] BM25 retrieval with filters, why-string and fail-open
- [x] Settings → Brain inspector, device-proven, snapshot export/import, delete confirmation
- [x] Hash-chained snapshot, tamper quarantine, device file verified off-device
- [x] 47 red-team cases green
- [ ] Memory injection into real prompts (E3b shadow mode; off by design)
- [ ] Real `count_tokens` calibration (needs a key)

### E4a — Library store, share intake, fetch, page, snapshot (gated 2026-12-15)
- [x] Task 0: hold-out protocol, unskipped snapshot tests, R-CTX reconciliation, injection criteria, future set seeded
- [x] Spec marked SPEC-MISSING; minimal Library version defined for owner confirmation
- [x] Store: canonical dedupe, credential redaction, folders, migrations, tiers, metadata-only
- [x] Share sheet SEND intake saving to last-used folder, Done/Undo, ~3 s auto-close + Undo, return to source
- [x] Native-only fetch with SSRF guard, redirect pipeline, content-type/size caps, WorkManager retry
- [x] Library page with folder chips, date groups, tiles, takes, tiers, status dots, swipe/long-press, composer
- [x] Hash-chained snapshot in `ei-home/library/`, tamper quarantine fail-open, internal storage
- [x] 36 red-team cases green; device proofs and portrait/landscape screenshots
- [x] Live public-page fetch on device: 3 real public pages indexed (Wikipedia, Google, Apple) on 2026-12-15; example.com classifies as `tls-chain-untrusted` (server-side chain to a removed root).
- [ ] Real browser UI share (adb SEND intents used instead)

### E4b — Library brain bridge (gated 2026-12-15)
- [x] BM25 index over title/excerpt/take with folder filter, incremental update, fail-open
- [x] `library_search` read-only tool; `owner_stance` separate from `snippet`; every result wrapped untrusted even with context.v2 OFF; 400-token cap
- [x] @Folder mention scoping, Attach from Library picker, Ask agent with these handoff
- [x] Citation gate flags missing or not-retrieved-in-turn item ids; citation chips open item detail
- [x] Local fake web server fixture (12 docs, 28 labelled queries); thresholds pre-registered from metric definitions; tune n=18 and sealed v2 n=10 recall@3 1.000, precision@3 0.333, zero take leaks
- [x] 20 injection payload cases plus mock-harness turns: no rule change, tool trigger, memory write or gate pass
- [x] Future set sealed (n=10) and run once: recall@3 1.000, precision@3 0.950, wrong 0.000, tokens/turn 100
- [x] Device proof of composer scoping, attachments and citation chip opening the item
- [ ] Sealed v1 burned by a harness bug before evaluating queries (declared; fresh sealed v2 used)
- [x] Live public-page fetch on device now proven (3 pages indexed; example.com honest `tls-chain-untrusted`). injection/context.v2 stay OFF (future n=10 < 30).

### E3b — context assembler in shadow mode (gated 2026-12-15)
- [x] CONTEXT_SPEC.md — SPEC-MISSING flagged, minimal C1–C10 defined for the owner to confirm
- [x] Seven sections, per-section budgets, deterministic truncation, untrusted delimiters
- [x] `context.v2` / `context.v2.shadow` flags, both off by default; v2 never sent
- [x] 30 turns: legacy request bytes identical with the flag off and on; no extra provider calls
- [x] Invariants green on every turn; shadow payload logged redacted with diff stats
- [x] Kill switch and fail-open tested
- [ ] Real `count_tokens` calibration (needs a key)
- [ ] context.v2 / memory injection switched on for real (needs the owner's GO)

## UNVERIFIED / carry-forward
- USB drive on hardware (E2): pick, ei-home, list, write, trash, copy with progress, unplug
  pause, replug resume. The pause path itself is proven on internal storage via the twin seam.
- Real provider requests — no key supplied; every provider request so far went to the local fake
  server. TLS failure classification and the model-cache expiry are unit-tested only.
- E2 credit is 11 of 12: the verified work is complete, one point is withheld for the
  hardware-only USB proof.
- E1 credit is 17 of 18: the provider path is proven end to end against a fake server, one point
  is withheld until a real key validates against a real endpoint.
- E3 is 14 of 14: both gates passed with evidence. Nothing was injected into a real prompt;
  switching context.v2 or memory on still needs the owner's explicit GO.
- Hold-out deviation: the harness runs the sealed set on every test run, so it was executed more
  than once. The file was never edited and no tuning used it; recorded in the E3a report. The E3
  hold-out is CONTAMINATED: used as repeated feedback, n=10; never a generalisation estimate.
- E4 credit is 9.5 of 10: E4a+E4b gates passed; live public-page fetch now proven on device
  (3 real pages indexed; example.com honest `tls-chain-untrusted`). Real browser share still not
  automated. Sealed v1 was consumed by a harness bug before evaluation; fresh sealed v2 n=10 ran
  once. Future set n=10 clears recall/precision but is below D-030 n≥30, so injection stays OFF.

## AT — Product Atlas (2026-12-16, docs only, no app code changed)
- [x] Completeness walk-through done first: route table from code + two device
  walks (twin build, all dock tabs/header/sheets/settings pages tapped).
  Reachable-but-unshot states listed honestly in screenshots/INDEX.md.
- [x] docs/ei/atlas/: 00_PRODUCT, 01_JOURNEYS (15 journeys), 02_SCREENS (22
  screens, exact template), 03_COMPONENTS, 04_DATA, 05_MESSAGES,
  06_FEATURES, 07_DESIGN_CONSTRAINTS, 08_GLOSSARY, screenshots/INDEX +
  seeded twin captures (portrait 12, landscape 5), ATLAS_SUMMARY,
  ATLAS_FULL, DESIGN_AI_PROMPT + SHORT (404 words), PASTE_TO_CLAUDE.
- [x] Checks: 71 data-testids + all CONTROLS.md classes indexed in atlas
  (script-verified 0 missing); fresh-eyes 20 questions answered (gaps
  flagged, not guessed); secrets/IP/serial scan clean (one false hit:
  "task-stripped").
- [ ] NOT done: deterministic EI_CAPTURE captures (spec PLANNED, unbuilt —
  seeded-twin protocol used instead); first-run/splash/share-intent/
  budget/offline states shot (code-proven only). No app code touched.

## BR — ei mark native assets (2026-12-16, native only, no in-app change)
- [x] BR1: original PNG kept untouched (committed as-found; note JPEG data
  under .png name). Colours sampled: cream #F8F5EE, ink #010101, yellow
  #FED203. Vector masters traced (docs/brand/ei-*.svg); overlay vs PNG:
  ink IoU 0.920 / yellow 0.950 / cream 0.986, 0.28% pixels differ.
  Owner notes recorded as D-044.
- [x] BR2: adaptive icon (full-bleed cream bg, mark re-centred in safe zone,
  monochrome layer for themed icons), legacy mipmaps all densities + round,
  Play Store 512 (docs/brand/store/icon-512.png). Proof sheet: full mark
  legible ≥96px, quotes muddy at 48px → simplified e+i variant used for
  mdpi legacy + notifications.
- [x] BR3: Android 12+ splash light (cream + ink mark) / dark (black +
  inverse), values-night override; white simplified notification silhouette
  drawable; label stays "ei"; in-app splash untouched.
- [x] BR4: typecheck clean, 414/414 tests, release APK audit PASS. Clean-tree
  twin build (one unrelated untracked mock html appeared mid-run; tracked
  tree clean, used --allow-dirty for that reason only). Device: launcher
  icon + label verified, splash light+dark frame-verified, Library
  before/after pixel-diff = zero app-pixel differences (only system clock
  + pointer glyph moved). Themed-icon toggle could not be applied via adb
  secure key that Pixel launcher reads — monochrome layer verified inside
  APK instead (aapt2 monochrome element present); needs owner toggle check.

## RD — Redesign on feature/ei-redesign (2026-12-16, steps 1–7 + fixes)

Implemented from `docs/ei/design/mocks/BUILD_PROMPT.md` + `app-complete.html`
(visual source of truth) against the atlas (behavioural source of truth).
- [x] Step 1 tokens/themes wholesale (obsidian/manuscript/juniper); step 2
  chrome/wordmark/header chip/splash; step 3 spark run rail/activity/budget/
  mic/calm errors; step 4 files workspace/ei-home grid/reader/trash;
  step 5 library stats/search/cards/save; step 6 settings caps/advanced/
  themes/about + guided add + brain switch; step 7 copy sweep, a11y, calm
  summaries. Follow-ups: settings sheet flex fix, calm ENOKEY copy,
  pending = "not checked yet", run time in local time.
- [x] Resume fix (W0-001): a156c33 changed a DoD interpolation without an
  allowlist update; suite was 413/414 at resume, now 415/415.
- [ ] NOT done: device re-proof of redesign HEAD (no device touched this
  run); DP table row above is stale (mockups were approved/used) — weights
  unchanged pending owner re-weighting. Total stays 61%.

## W0 — Unified Audit Wave 0 (docs/ei/UNIFIED_AUDIT.md, 2026-12-16)

- [x] 0.4a ask-mode plan gate: `ask.planGate=false` wired in runloop/DoD;
  ask answers immediately even if the provider replies plan-shaped;
  test red→green (W0-002, commit efc5a9f).
- [ ] 0.4b/c restored-session read-only + approve-all (spark.ts).
- [ ] 0.1 memory injection LIVE — BLOCKED on owner GO (audit recommends
  retiring the n≥30 gate; prior record needs explicit owner GO).
- [ ] 0.2 gateFinalMessage wiring; 0.3 trace consent + durable sink;
  0.5 two-step provider setup; 0.6 streaming render; 0.7 prune/truth;
  0.8 flow micro-fixes.
