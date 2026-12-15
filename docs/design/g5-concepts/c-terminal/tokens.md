# C — Terminal Grid (Brutalist Console) — design system

A hacker control room: visible grid lines, square corners, mono everywhere, top segmented tabs. Zero decoration — structure is the aesthetic. For owners who trust density and distrust chrome.

## Rationale
Layout serves the control-room premise via: top segmented tabs + full-bleed grid panels — every pixel is data, nothing decorates.
Motion: fade/slide ≤200ms ease-out only; all motion disabled under prefers-reduced-motion (no exceptions). Touch targets ≥48dp everywhere. One accent discipline: accent marks the single primary action/state per screen; success/warn/danger never borrow accent hues.

## Palette (hex)
| Token | Value |
|---|---|
| `--ei-bg` | `#0a0a0b` |
| `--ei-raised` | `#111113` |
| `--ei-surface` | `#17171a` |
| `--ei-surface2` | `#1f1f23` |
| `--ei-line` | `#2a2a2e` |
| `--ei-fg` | `#e8e8e8` |
| `--ei-muted` | `#a3a3a3` |
| `--ei-faint` | `#8a8a8a` |
| `--ei-accent` | `#a78bfa` |
| `--ei-accent-ink` | `#17102e` |
| `--ei-ok` | `#7ee787` |
| `--ei-warn` | `#e3b341` |
| `--ei-danger` | `#ff7b72` |

## Contrast (WCAG, computed 1G method; AA normal text = 4.50 minimum)
| Text token | on --ei-bg | on --ei-raised | on --ei-surface | on --ei-surface2 |
|---|---|---|---|---|
| `--ei-fg` `#e8e8e8` | `16.15` AAA | `15.39` AAA | `14.60` AAA | `13.41` AAA |
| `--ei-muted` `#a3a3a3` | `7.85` AAA | `7.48` AAA | `7.09` AAA | `6.51` AA |
| `--ei-faint` `#8a8a8a` | `5.73` AA | `5.46` AA | `5.18` AA | `4.76` AA |
| `--ei-accent` `#a78bfa` | `7.27` AAA | `6.93` AA | `6.57` AA | `6.04` AA |
| `--ei-ok` `#7ee787` | `12.88` AAA | `12.28` AAA | `11.64` AAA | `10.69` AAA |
| `--ei-warn` `#e3b341` | `10.17` AAA | `9.69` AAA | `9.19` AAA | `8.44` AAA |
| `--ei-danger` `#ff7b72` | `7.85` AAA | `7.48` AAA | `7.09` AAA | `6.51` AA |

Every text token above meets AA (≥4.5) on every background it appears on; worst pair is stated per token in the table. `accent-ink` is used only as text on `accent` fills.

## Typography (one scale)
| Role | Size | Weight | Font | Use |
|---|---|---|---|---|
| display | 28px | 600 | display stack | Home hero, sheet titles |
| title | 20px | 600 | display/body | Screen titles |
| heading | 16px | 600 | body | Card heads |
| body | 15px | 400 | body | Messages, rows |
| small | 13px | 400 | body | Meta, secondary |
| micro | 11px | 600 UPPERCASE | mono | Kickers, labels (tracking +0.08em) |
| mono-data | 12px | 400 | mono | Paths, diffs, code, ids, times |

## Spacing / radius / elevation
- Spacing scale: 4 / 8 / 12 / 16 / 24 / 32 / 48 (no other values; insets use safe-area env).
- Radius: s=0px m=2px l=4px pill=999px (concept-defining).
- Elevation: 3 tiers only — bg (page) < raised (cards) < surface (raised cards/inputs); sheets add scrim rgba(0,0,0,0.6) + radius-l. No shadows except sheet scrim separation.
- Scrim: rgba(0,0,0,0.6); borders 1px --ei-line.

## State coverage (Blueprint 1F → frame)
Home: populated + first-run (no provider) chip states · Spark: populated run / busy / error / first-run / budget-reached · Library: populated / fetching / failed+retry / empty · Files: populated / root-warning / no-root denied / empty folder / transfer progress · Settings: list / add / detail / destructive-confirm · Brain: consent unset-granted-denied / empty / corrupt status / populated · Splash ✓ · Offline banner + loading skeletons in States frame.
