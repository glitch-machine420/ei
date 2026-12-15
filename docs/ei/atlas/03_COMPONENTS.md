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
