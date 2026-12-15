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
