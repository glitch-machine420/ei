# PASTE_TO_CLAUDE — brand (BR) run hand-off

## What shipped (native assets only; zero in-app visual change)
- Masters: `ei-mark.svg`, `ei-tile.svg`, `ei-mark-inverse.svg`,
  `ei-lockup-horizontal.svg`, `ei-silhouette.svg` (traced from the
  untouched original; sampled cream #F8F5EE / ink #010101 / yellow #FED203).
- Android: adaptive icon (cream full-bleed background @color, re-centred
  mark foreground vector, Android 13+ monochrome layer), legacy mipmaps
  mdpi–xxxhdpi + round, Play Store `store/icon-512.png`.
- Splash (Android 12+): light cream+ink mark, dark (values-night) black+
  cream inverse; notification white simplified silhouette drawable.
  In-app splash unchanged, label stays "ei".

## Renders (in docs/brand/proof/)
- `ei-mark-overlay-diff.png` — vector vs original (red = JPEG AA edges).
- `icon-masks-sizes.png` — circle/squircle/rounded × 192/96/48px: full mark
  legible ≥96px; quotes muddy at 48px → simplified variant adopted below.
- `icon-small-variant.png` — full vs simplified (e+i, bigger dot) at 48px +
  white-on-dark notification sample. Simplified used for mdpi legacy icons
  and the notification drawable; vectors elsewhere scale cleanly.
- `launcher-icon-crop.png` — on-device drawer: cream circle, mark, "ei".
- `splash-light-crop.png` / `splash-dark-crop.png` — on-device native
  splash frames (screenrecord-extracted): cream+ink / black+inverse.
- `br4-library-before.png` / `br4-library-after.png` — pixel-diff proof:
  below the status bar the ONLY differing pixels are the pointer glyph in
  two positions (2 clusters ~950px each); zero app pixels changed.

## Verification numbers
414/414 tests · typecheck clean · release APK audit PASS · clean twin
build 16b9375 installed on device · overlay IoU ink .920/yellow .950/cream .986.

## Questions / human checks
1. **Themed icons**: Pixel launcher ignored `settings put secure
   themed_icons_enabled 1` via adb. Please toggle Themed icons in
   Wallpaper & style on the phone and eyeball "ei" — monochrome layer is
   verified inside the APK (aapt2), but the live tinted look is unproven.
2. **Splash timing feel**: native splash is brief before the in-app splash;
   light-mode cream flash may read as a flicker on launch — tell me if you
   want the native splash icon larger or the brief splash suppressed later.
3. **Store similarity search** (D-044 checklist item): the mark was
   AI-generated; run the search before any store release.
4. **Horizontal lockup** interpretation: tile + quote-less "ei" wordmark
   reusing the same letterforms. Confirm this matches your intent for headers.
5. **48px simplified variant** (quotes dropped) — confirm acceptable for
   tiny sizes/notifications, or should quotes stay at all sizes?
