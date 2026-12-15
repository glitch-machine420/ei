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
