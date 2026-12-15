# ei UI inventory (D0)

Screens (render functions in src/ui/):
- Home (src/ui/shell.ts + main.ts) — model chip, providers chip, settings gear, composer.
- Files (src/ui/files.ts) — file list, root warning, transfer progress, trash view.
- Library (src/ui/library.ts) — composer, url input, search, selection bar, item detail, move sheet, undo snack.
- Settings & Providers (src/ui/settings.ts) — kind select, key input, validate, model list, mic chip.
- Brain inspector (src/ui/brain.ts) — brain list, counts, DNA, records.
- Spark (src/ui/spark.ts) — plan card, write card, attach picker, composer scope, status.

Each screen is a pure (state) => string render function invoked by main.ts. No UI framework. Interactive controls are wired via data-* attributes handled in main.ts.

Baseline screenshots: docs/ei/ui/baseline/SCREENSHOTS.md (build ba32d5aa2245).
Baseline controls: docs/ei/ui/baseline/CONTROLS.md.
