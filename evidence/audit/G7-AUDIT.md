# G7 page-by-page multi-team audit (app-wide: all 5 surfaces × 5 themes)

Scope note: the brief's placeholders (<PAGE_NAME_OR_ROUTE>, themes, paths) arrived
unfilled; run scoped to the maximal interpretation — every surface (Spark, Files,
Library, Build, Settings sheet, splash-by-cascade) under all five themes.
Evidence: evidence/audit/G7-AUDIT-RAW.txt (greps/suite/tree),
evidence/G7-5D.txt (theme table + histograms), scripts in /tmp (listed below).
Device: build 8c96bb6 → apk c795f066 (post-G7.5-fix), installed sha-identical.

## 1. Stage 1 Diagnosis (pre-fix, no code changed)
Conforming: theme engine distinct on device (5-row computed-style table: bg/accent/
surface/btn/scrim all differ per theme — nightshift #05070d/#2dd4bf, alabaster
#e9e4d8/#0d5f4f, obsidian #000/#7aa2f7, coastal #f7f2e7/#B54E2A, midnight
#070812/#b3a1ff); histograms measurably distinct (means (12,17,25)/(227,224,212)/
(12,12,14)/(241,235,224)/(16,18,31)); header identical + conforming on every
surface × theme (wordmark+spacer+hidden chips+gear, no title, gear right,
0 clipped elements); settings sheet opens under every theme with 5 swatches.
Defects found: (a) icon-btn measured 34px on the STALE installed build (1519ba3)
— G7.5's 48dp fix existed in source but had never been device-built; (b) one
transient 0-height button sample (measurement noise on light themes, re-measured
clean below). No engine defect: the "broken theme" hypothesis is disproven.

## 2. Team findings & fixes
Theme & Token: five distinct computed rows (table above); zero raw hex/rgba
outside token/theme files (grep NONE); scrims theme-mapped per theme; serif
confined to reading surfaces (libTitle/libTake/settings notes = Georgia), mono on
instruments (dock labels, file names) — spec-conformant. Pill audit: 999px
survives only on chips/dots/badges/seg-track/progress/icon-circle (circular
affordances, not the button scale — documented below as non-blocking).
Layout & Chrome: header children=5 identical across all surfaces/themes; no
duplicate bars, no titles, zero horizontal clip; settings sheet scrim theme-aware.
Interaction & Ergonomics (post-fix device re-measure, all 5 themes): spark
primary 56, .ei-btn ≥48, icon-btn 48 hit target (visual 34 inside), seg 40,
lib-ops 40 — CONTROLS.md scale holds everywhere.
Verification & Release: suite 414/36 green at HEAD 8c96bb6; tree clean; one
commit this audit (evidence only); ledger updated (G7-A row).
Fixes: none required beyond already-committed G7.5 (icon-btn 48dp etc.) —
this audit built and device-proved them (the one real gap: fixes had not been
installed on device before this audit).

## 3. Evidence & artifacts
- evidence/audit/G7-AUDIT-RAW.txt (grep/suite/tree, this run)
- evidence/G7-5D.txt (Stage-1 computed table + 5-theme histograms)
- /tmp/gaudit.js, /tmp/gaudit2.js (capture scripts, untracked)
- evidence/g75/spark-*.png, evidence/g7/coastal-*.png (captures)
- evidence/G6-LEDGER.md (G7-A row), evidence/LEDGER.md

## 4. Sign-off verdict: PASS

- **Sign-off**: WITHDRAWN by owner (D-043, 2026-12-15) — only the exact line "OWNER-PASS UI" counts. Prior claim on build `8c96bb6` / APK `c795f066` superseded.
Remaining non-blocking notes: (1) .ei-icon-btn is a 48dp circular control —
CONTROLS.md should mention circular icon controls as a sanctioned shape;
(2) theme swatches sample active-theme tokens (per-swatch previews would need
raw hex outside tokens.css — frozen rule forbids); (3) one transient 0-height
button sample in the first diagnostic pass, clean on re-measure.
