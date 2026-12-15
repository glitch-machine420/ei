# ei brand — the ei mark

The **ei mark**: a heavy black lowercase **e** in typographic quote marks
(“e”), followed by a black **i** whose dot is a yellow circle. App name is
always lowercase **ei**. The original artwork
(`source/ei-logo-original.png`, 1024×1024 — note: JPEG data under a .png
name) is kept **untouched**; everything else is rebuilt from the vector
masters here. The logo was AI-generated — before any store release, run a
similarity search (owner note, D-044).

## Colours (sampled from the original PNG, median pixels)

| Name | Value | Where sampled |
|---|---|---|
| Cream | `#F8F5EE` | tile field median (248,245,238) |
| Ink black | `#010101` (≈ black) | letterforms median |
| Signal yellow | `#FED203` | dot median (254,210,3); mean #FCD20E |
| White margin | `#FFFFFF` | surround of original only — not a brand colour |

### Contrast rules (owner-set, D-044)

- **Yellow is a fill only**: black (or ink) content may sit *on* yellow;
  yellow may be a filled shape (the dot) on cream, black, or dark
  backgrounds. **Never** yellow text, yellow icons/lines, or yellow on
  light backgrounds for anything meant to be read — yellow on cream/white
  is only ~1.3:1.
- Cream `#F8F5EE` is a light surface: ink text on it is ~19:1. Yellow dot
  on cream is a *shape*, not text — keep it filled and ≥ the dot's master
  proportion; never shrink it into a hairline.
- Ink on yellow: #010101 on #FED203 ≈ 13:1 — safe for bold text/short labels only.
- Inverse (cream mark on black tile) keeps the yellow dot yellow.

## Geometry (measured from the original, 1024 canvas)

- Tile: 198→824 both axes (626px), corner radius 110px.
- Mark lockup bbox: x 259→604, y 575→764 (quotes y591→645; e 333→461 ×
  631→764; i stem 562→601 × 633→762; dot centre ≈ (581.5, 596.5), r 22.5).
- Masters are traced from these contours (crack-following + simplification;
  e smoothed). Overlay vs original: ink IoU 0.920, yellow 0.950, cream
  0.986; 0.28% of pixels differ >40/255 — residual is JPEG anti-aliasing
  vs hard vector edges (`proof/ei-mark-overlay-diff.png`).

## Masters in this folder

| File | Use |
|---|---|
| `ei-tile.svg` | Full original composition (cream tile + mark lower-left) — reference/store source |
| `ei-mark.svg` | Mark only, ink on transparent — headers/documents |
| `ei-mark-inverse.svg` | Cream mark on black tile, yellow dot kept — dark splash, dark surfaces |
| `ei-lockup-horizontal.svg` | Tile + “ei” wordmark — headers where a lockup is needed |
| `ei-silhouette.svg` | Single-colour (`currentColor`, dot included) — notifications/favicons; tint gives white-on-transparent for notification icons |
| `proof/ei-mark-overlay-diff.png` | Vector-vs-original diff evidence |

## Clear space & minimum sizes

- Clear space: at least the height of the yellow dot (r22.5 → Ø45 units at
  master scale) on every side of the mark; never add the white margin —
  it is not part of the mark.
- Minimum sizes: full mark (quotes+dot) ≥ 24dp wide in print/screen
  contexts; below that use the simplified small-size variant (BR2 proof
  decides) — typically “ei” without quotes, dot enlarged, or dot dropped
  to a plain i-dot in ink for the silhouette at tiny sizes.
- Never: recolour the dot, outline the letters, rotate, stretch, add
  effects/shadows, set the mark in yellow, or place ink mark on busy photos.

## Lockups — when each is used

- **Tile** — launcher icon, Play Store listing, About screen, first-run.
  (Launcher uses the adaptive-icon construction in BR2, not the tile file.)
- **Horizontal lockup** — in-app headers (later), documents, web.
- **Mark only** — splash centre (later in-app), empty states, favicon source.
- **Inverse** — dark-mode splash, dark headers/surfaces.
- **Silhouette** — notification small icon (white), monochrome/fax contexts.

## The yellow dot as living status (design intent for LATER)

The dot is ei's status indicator: **idle = still** (a quiet filled dot);
**working = gentle pulse** (slow scale/opacity breathing, never flashing);
**reduced motion = still always** (honour `prefers-reduced-motion` /
Android animator settings). When the new in-app look is chosen it may
also serve as the status orb in headers. It is never a button by itself
and never pulses in error colours — errors are calm text, not dot alarm.

## In-app places to apply the brand LATER (out of scope for the BR run)

Chosen only once the new look is picked: header lockup (wordmark +
status dot), About panel, first-run hint, empty states (Build/Library/
Brain), status orb by the model chip, theme palette derivation (cream/
ink/yellow as the anchor family — note the yellow contrast rules above
before any theme uses it), and the in-app splash animation (the current
wordmark splash stays until then). Native splash (BR3) already uses the
mark; in-app splash unchanged in this run.
