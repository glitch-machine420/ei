# ei — Unified UI/UX Report (Blueprint → G7 (OWNER-PASS WITHDRAWN (D-043) WITHDRAWN))

One file, whole arc: from the read-only audit of the placeholder shell to the
withdrawn-sign-off Nightshift × Field-Journal design system with a five-theme engine.
Date: 2026-12-15. HEAD at sign-off: `6d9d9b4` (build line `8c96bb6`, audited
APK `c795f066`). Suite at sign-off: 414 tests / 36 files, all green.

## 0. Method (what made this evidence, not narrative)

- **Blueprint first** (`docs/EI_BLUEPRINT.md`): exhaustive inventory — screen
  map, component inventory, tokens + drift, state matrix (1F), wiring/orphan
  audit, overlay divergence (1H), contrast math (1G), motion inventory (1I).
  Every later change traces to a finding or a ruling recorded in DECISIONS.md.
- **Objective proofs**: masked pixel-diff tool (`scripts/pixel-diff.py`),
  seeded deterministic capture protocol, CDP computed-style tables,
  WCAG contrast computed by the 1G method, escape-lint ratchet
  (`scripts/check-escape.mjs`), per-commit ledger (`evidence/LEDGER.md`,
  ids G1-1…G7-A) with sha256 evidence files, approved-deltas ledger
  (`evidence/G6-LEDGER.md`) — any pixel change not in the ledger = defect.
- **Gate discipline**: one atomic commit per item, suite green + clean tree
  each, halt on first failure, device install with sha-verified provenance
  (gitHead-embedded builds).

## 1. Phase timeline

| Gate | Commit | What landed |
|---|---|---|
| Blueprint (read-only) | `ea7a46c` | Parts 1–1I audit baseline; 17 ranked findings; skin-readiness verdict |
| G1 correctness/security | `6ab506f`…`45e0ac3` | Shared `esc()` + lint (5 local copies → 0); cross-session flush-pollution fixed (test-first); session redaction + 7-day expiry; shadow assembly gated off; orphans pruned to `tests/fixtures/`; Spark errors moved into render state |
| G2 token freeze | `ea7a46c`→`202186a` | z-index tokens (6 raw → 0), `--ei-target` 48dp (5×44px → 0), spacing/type tokens (5/13/34px → 0), hex/scrim tokens (7 sites), distinct `--ei-warn #d97742` (hue 21, AA 6.67/6.00), ratio comment truthed (faint/accent-dim = AA-large only), motion inventory |
| G3 store ports | `9845c88`…`935bb2b` | `subscribe()` on library/brain/provider stores (persist-anchored, error-isolated, no loops); UI freshness via subscription (additive); seeded capture protocol proves determinism (detail+dest self-diffs ZERO, byte-identical pairs) |
| G4 sheet primitive | `561c824`…`1ab9035` | One overlay contract: backdrop (suppressed on destructive confirms), Escape, history-backed hardware back (consumes one popstate; second back behaves as before), focus trap + restore, scroll-lock; three idioms migrated; one z tier (40 retired); per-sheet pixel-diff ZERO; `focusInitial` caught + fixed a real pixel move (share input ring) |
| G5 concepts | `b7f0ca2` | Three full concept frames + tokens + computed contrast tables: Nightshift (ops console), Field Journal (editorial dark), Terminal Grid (brutalist); owner chose **Nightshift chassis × Field Journal voice** |
| G6 implementation | `12b00ec`…`9d253c9` | Token overlay (palette/radius/display font; warn kept), per-surface skins (header strip, serif hero, orb dock, spark instruments, files mono, library serif reading surfaces, settings top-rule, splash tag + reduced-motion); all text×background pairs AA (worst 5.02); markup/wiring untouched (CSS-only) |
| G7 brand & themes | `fbde7f6`…`c8a8ff4` | Home tab removed (4-tab dock + raised orb, launches Spark, About in Settings); slim header (logo+gear); instrumentation behind Advanced toggle (off by default); zero-provider hint; files rows → name+size+··· sheet; Build "arriving" surface; copy pass; control scale 40/48/56 + 4 variants + states (`CONTROLS.md`); theme engine `data-theme` → `--ei-*` with nightshift default + alabaster/obsidian/coastal/midnight (all-AA, coastal CTA `#B54E2A`/ink 4.74); theme switcher — instant, persisted, survives relaunch (device-proven) |
| G7.5 redo + audit | `8c96bb6`, `ed8812e` | Defect redo: engine verified NOT broken (5-row computed-style table + 5 distinct histograms: means (12,17,25)/(227,224,212)/(12,12,14)/(241,235,224)/(16,18,31)); controls conformance fixes (icon-btn 48dp hit target, seg/lib-op to 40 scale); app-wide 4-team audit **PASS** → **OWNER-PASS WITHDRAWN (D-043)** |

## 2. The shipped design language

- **Chassis — Nightshift (Concept A):** deep blue-black `#05070d` with a
  three-tier surface ladder (raised/surface/surface2), jewel-teal accent
  `#2dd4bf` used sparingly (one primary action per surface), status-strip
  header, instrument cards, raised Spark orb in the dock thumb zone.
- **Voice — Field Journal (Concept B), reading surfaces only:** serif
  display (Georgia) for splash tag, Library titles/takes/detail excerpts,
  settings notes, and human copy moments. Palette stays 100% Nightshift;
  structure always wins over dressing where they meet.
- **Instruments are mono:** dock labels, file names, crumbs, chips, diffs,
  paths, stamps — always `--ei-font-mono`.
- **Semantic hues:** ok `#4ade80`, warn `#d97742` (kept from G2; distinct hue
  from accent by ruling), danger `#fb7185` — calm, never alarming.
- **Controls (`docs/design/CONTROLS.md`):** heights 40/48/56
  (`--ei-ctrl-h-sm/-h/-lg`), one radius family (s/m/l; 999px only for the
  sanctioned circular set: icon buttons, dots, badges, chips, segment
  tracks, progress), variants primary/secondary/ghost/danger, states
  pressed/disabled/focus-visible, hover n.a., all motion ≤200ms and fully
  off under `prefers-reduced-motion`.
- **Overlays:** one sheet primitive — backdrop/Escape/back close, focus
  trapped + restored, body scroll-locked, destructive confirms ignore
  backdrop but always cancel safely.
- **Freshness:** stores notify; UI re-renders by subscription, not timers.
- **Themes:** `--ei-*` canonical; `data-theme` overrides. nightshift (default,
  the approved blend) + alabaster (light paper), obsidian (pure black/blue),
  coastal (sand + mandated `#B54E2A`, CTA pair 4.74), midnight (navy/violet).
  Every shipped theme carries a full computed contrast table, all text×all
  backgrounds ≥4.5:1 — no theme ships sub-AA. Switcher: 5 swatches,
  instant, persisted, remembered across launches.

## 3. Accessibility & honesty rules baked in

- ≥48dp touch targets everywhere (icon buttons: 48dp hit area wrapping 34px
  visuals); AA contrast enforced by computation at every gate (G2, G6, G7,
  audit — zero failures at sign-off); reduced-motion respected (the 1I
  finding — only one guarded animation pre-G7 — is fixed app-wide).
- Every Blueprint-1F state has a designed treatment (empty/error/denied/
  busy/fetching/failed/first-run/consent/budget-reached); instrumentation is
  invisible unless Advanced is enabled; mock/demo labelling is honest and
  twin-gated; the build stamp says exactly what is and is not built.

## 4. Evidence map

- Ledgers: `evidence/LEDGER.md` (G1-1…G7-A with sha256), `evidence/G6-LEDGER.md`
  (approved deltas per commit), DECISIONS.md (D-039…D-042 owner rulings).
- Reports: `docs/EI_BLUEPRINT.md`, `docs/design/CONTROLS.md`,
  `docs/design/g5-concepts/` (concepts + contrast tables),
  `evidence/audit/G7-AUDIT.md` (final 4-team audit, OWNER-PASS WITHDRAWN (D-043) line),
  per-gate evidence files (`G1-*…G7-5D`, `V-*`, `U0-*`).
- Tooling kept: `scripts/pixel-diff.py`, `scripts/check-escape.mjs`,
  seeded capture scripts (`scripts/checks/g3-seeded-*.js`, `g4-*-interact.js`).

## 5. Known residues & owner notes (all documented, none blocking)

1. Theme swatch chips sample the *active* theme's tokens; per-swatch
   true-colour previews would need raw hex outside `tokens.css` (forbidden).
2. Library-detail cross-install pixel-diffs remain fetch-race-sensitive
   (capture determinism proven *within* a session; product code untouched).
3. Capture noise on a contended device (pointer tip, notification banners,
   storage drift) is documented per occurrence in evidence files.
4. Header carries two hidden (aria-silent) status chips that Advanced
   unhides — kept in DOM for the chip-update contract.
5. Splash/first-paint theme application is proven; a theme-picker preview
   inside the About flow is a future nicety, not a gap.

**Verdict: UI/UX program complete; sign-off WITHDRAWN (D-043).** G7-A audit: PASS (sign-off later WITHDRAWN by owner, D-043) (build `8c96bb6` / APK `c795f066`, 414/36 green, all five
themes AA-clean on device).
