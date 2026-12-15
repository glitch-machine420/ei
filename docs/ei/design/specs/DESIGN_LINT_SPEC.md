# Design lint spec (V5d-ii) — look-independent

Mechanical rules enforced by host tests/scripts (no eyeballing). Each rule
has an ID, a check, and a failure message. Lint runs in `npm test` and in
the release gate.

## Rules

| ID | Rule | Check |
|---|---|---|
| DL-COLOR-1 | No colour literals outside tokens | Scan src/styles + inline styles for `#hex`, `rgb(`, `hsl(` outside `tokens.css` token definitions → fail with file:line. SVG fills likewise. |
| DL-COLOR-2 | One harmonised palette | Semantic colours (error/warning/success/info/disabled/accent) defined ONLY as token aliases derived in tokens.css; raw default red/blue/green literals banned anywhere. |
| DL-CONTRAST-1 | AA contrast for every token pair | Contrast table computed in test: all foreground/background token pairs used together ≥ 4.5:1 (normal text), ≥ 3:1 (large/non-text); custom small-text pairs strive 7:1 and warn < 7:1. Table printed in test output; failures list pair + ratio. |
| DL-TOUCH-1 | 48dp targets | Interactive elements declare min-height/min-width tokens ≥ 48dp-equivalent; lint scans CSS classes for interactive selectors. |
| DL-STATE-1 | All required states per feature | FEATURE_REGISTRY_SPEC lint: every built/mock feature implements loading/empty/error/offline/permission-denied/success/partial (+ declared extras). |
| DL-GOLDEN-1 | One golden per state | Golden exists for every (feature × state); exact-zero pixel diff in capture mode; missing golden = fail. |
| DL-ICON-1 | Icons are tokens | No emoji/hand-drawn inline SVG paths in feature code; icons resolve from the icon set by token id; provider marks monochrome. |
| DL-MOTION-1 | Reduced motion | All animations/transitions gated by `prefers-reduced-motion` token; lint scans for ungated `transition`/`animation` outside the motion token file. |
| DL-TRUTH-1 | No mock-as-real | `mock`-status features carry labelling; release bundle scan (release-mock gate) extended to demo-data markers; strings like "in-memory" must be gated or removed in release. |
| DL-A11Y-1 | Labels | Interactive elements require accessible name (aria-label or text); lint over rendered DOM snapshots in tests (axe-style checks where available). |
| DL-BACK-1 | System back | Every sheet/screen stack level handles back (pop or honest exit); tested per feature in registry. |

## Contrast table (generated)

The lint test emits the full token-pair contrast table (pair, ratio,
pass/warn/fail) into evidence on each run. Palette changes regenerate the
table; a falling pair blocks merge. This satisfies REQUIREMENTS #7
"verify all token pairs" mechanically.

## Enforcement points

1. `npm test` (host): DL-COLOR-*, DL-CONTRAST-1, DL-STATE-1, DL-TRUTH-1
   (bundle scan), DL-BACK-1 registry checks.
2. Capture gate (device, twin capture build): DL-GOLDEN-1 exact diffs.
3. Release gate: DL-TRUTH-1 bundle scan re-run on the release artefact.

Failures are build-breaking; no baseline/allowlist without a dated decision
entry (mirrors D-040 no-tolerance spirit).
