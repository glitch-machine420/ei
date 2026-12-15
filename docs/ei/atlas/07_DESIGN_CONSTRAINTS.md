# 07 — Design constraints (platform, limits, and things that must never change)

## Platform

- **Capacitor WebView on Android** (`capacitor.config.json`: appId
  `com.ei.agent`, webDir `dist`, androidScheme https, mixed content off,
  input capture on, logging none). All UI is HTML/CSS/JS inside Android;
  TalkBack sees the web accessibility tree — semantic HTML + aria-labels
  are the a11y path (no native-widget guarantees).
- **Portrait first, landscape supported**: layout is one centred column
  (max-width 720px) in both; landscape shots (`screenshots/landscape/`)
  show the same column with more vertical waste. Design must work at
  ~360–520dp wide, any height; no multi-pane layouts exist today.
- **Safe areas**: header padded by `safe-area-inset-top`, dock by bottom
  inset (`tokens.css`). Gesture-nav phones: dock must clear the gesture bar.
- **Offline/fonts**: zero webfont downloads (system sans/serif/mono);
  app works fully offline except provider calls + page fetches. No
  service-worker/offline badge exists.
- **Performance**: library fetch/render is incremental (known large-page
  handling: 2 MB cap); model lists cap render at 200; run snapshot caps
  at 256 KB. Image-heavy redesigns must budget for low-end WebView scroll.

## Ergonomics / accessibility (req 7 — current truth)

- Touch targets: ★ scale 40 sm / 48 default / 56 CTA (CONTROLS.md),
  sanctioned circles 48 hit / 34 visual. Row `···` and sm ops are 40 —
  below 48; designer should re-verify with owner (old audit risk).
- One-handed: dock bottom-centre Spark disc is the primary action;
  run/approve buttons sit low or mid-card. Sheets are bottom-anchored.
- Contrast: all text token pairs ≥4.5:1 computed per theme (evidence
  tables G6/G7). Status dots/caps also carry text labels (title/aria) —
  never colour-alone for meaning (muted by "unknown" suffix text).
- Reduced motion: splash shortens; pressed-state transform disabled;
  sheet transitions UNKNOWN from reduced-motion audit — designer must
  specify + verify.
- TalkBack: dock `aria-current`, icon buttons labelled, progressbar role;
  but placeholder-only labels (library search), suffix-only unknowns, and
  bracket citations `[lib-0001]` read poorly — specify spoken forms.
- System back: sheets consume back via history push (sheet.ts); tabs are
  hash routes — back behaviour across tabs needs designer verification.

## Navigation rules (observed, keep or consciously change)

1. Four dock tabs only; Spark is default landing (unknown hash → Spark).
2. Settings is a **sheet over any tab**, with internal views (list/add/
   detail/brain/record/confirm) — never a tab. Brain is reached *only*
   via Settings → brain (discoverability problem).
3. Library panels (settings/search/composer/detail) are **in-page**
   replacements/toggles, mutually sticky across tab switches (state kept).
4. Sheets: one at a time; Escape/back/backdrop = cancel, never confirm;
   destructive confirms ignore backdrop.
5. Citation tap = tab jump + open detail (only cross-tab deep link today,
   plus OS share → Library).

## Colour/tone rules (req 5 — target state vs today)

Target: one harmonised palette; semantic colours derived, no raw default
red; calm error copy. Today: semantic tokens exist per theme
(danger/ok/warn redefined ×5 themes) but hues are still "patched default"
(RGB reds/greens/blues) per `docs/design/REPORT_UI_UX.md`; swatch preview
fails in dark theme; provider logos: none shown yet (monochrome rule
applies when catalogue lands). Designer brief: re-derive the whole
semantic ramp from each theme's accent family and re-verify AA pairs.

## Must never change (safety behaviours — redesign around, not over)

1. **Per-write approval**: nothing the agent proposes is written without
   the owner's tap on that diff (reject = unchanged workspace).
2. **Plan approval gate** before writes are considered; escape-path
   attempts blocked before any write, with honest "blocked" status.
3. **Keys**: typed once, stored natively, never rendered back (only
   last-4), never in exports/logs/screenshots; validation = 1 GET.
4. **Destructive confirms**: provider delete, brain delete, trash purge,
   conflict overwrite — two-step, backdrop-proof, Escape-cancels.
5. **Consent**: traces/Brain recording off until granted; redaction
   before record (never display-then-redact).
6. **Honesty labelling**: demo labelled demo; unknown capabilities say
   "unknown"; unfinished surfaces say so (Build tab); memory not injected
   says so. No fake success, no silent failures.
7. **Budget pre-send check**: runs/providers refuse *before* network when
   caps hit; caps settable only by owner path, never by agent output.
8. **Library fetch guards**: private/credential links never fetched;
   TLS-untrusted text discarded; 2 MB cap; results explain themselves.
9. **Workspace scope**: relative paths only; `..`/encoded traversal refused
   in JS *and* native; trash-before-delete for files.
10. **Append-only memory**: edits are new events; deletes are tombstones;
    snapshots hash-chained; tamper quarantined, never trusted.

## Numbers a designer can quote

Session 7 days · model cache 30 min · run snapshot 256 KB · page cap
2 MB · model render cap 200 · splash 850/250 ms · dock 64dp+inset ·
header 56dp · content max 720px · touch 40/48/56 · themes 5 · providers
built-in presets 4 (+custom) · catalogue snapshot 330 providers (no UI).
