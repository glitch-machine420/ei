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
