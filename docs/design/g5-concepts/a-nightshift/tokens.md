# A — Nightshift (Ops Console) — design system

A mission-operations console: a live status strip on top, instrument cards with corner ticks, and a raised jewel-teal Spark orb in the dock thumb zone. Dense, calm, technical — the phone as a control room wall.

## Rationale
Layout serves the control-room premise via: live status strip + raised centre Spark orb (primary action in thumb zone), instrument cards, mono data discipline.
Motion: fade/slide ≤200ms ease-out only; all motion disabled under prefers-reduced-motion (no exceptions). Touch targets ≥48dp everywhere. One accent discipline: accent marks the single primary action/state per screen; success/warn/danger never borrow accent hues.

## Palette (hex)
| Token | Value |
|---|---|
| `--ei-bg` | `#05070d` |
| `--ei-raised` | `#0a0e17` |
| `--ei-surface` | `#101623` |
| `--ei-surface2` | `#161e2e` |
| `--ei-line` | `#1e2739` |
| `--ei-fg` | `#e8eef7` |
| `--ei-muted` | `#a7b4c9` |
| `--ei-faint` | `#8494ad` |
| `--ei-accent` | `#2dd4bf` |
| `--ei-accent-ink` | `#04211d` |
| `--ei-ok` | `#4ade80` |
| `--ei-warn` | `#f0b35e` |
| `--ei-danger` | `#fb7185` |

## Contrast (WCAG, computed 1G method; AA normal text = 4.50 minimum)
| Text token | on --ei-bg | on --ei-raised | on --ei-surface | on --ei-surface2 |
|---|---|---|---|---|
| `--ei-fg` `#e8eef7` | `17.27` AAA | `16.55` AAA | `15.51` AAA | `14.30` AAA |
| `--ei-muted` `#a7b4c9` | `9.61` AAA | `9.20` AAA | `8.63` AAA | `7.95` AAA |
| `--ei-faint` `#8494ad` | `6.54` AA | `6.27` AA | `5.87` AA | `5.42` AA |
| `--ei-accent` `#2dd4bf` | `10.82` AAA | `10.37` AAA | `9.72` AAA | `8.96` AAA |
| `--ei-ok` `#4ade80` | `11.56` AAA | `11.08` AAA | `10.38` AAA | `9.57` AAA |
| `--ei-warn` `#f0b35e` | `10.85` AAA | `10.40` AAA | `9.75` AAA | `8.99` AAA |
| `--ei-danger` `#fb7185` | `7.48` AAA | `7.17` AAA | `6.72` AA | `6.20` AA |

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
- Radius: s=8px m=14px l=20px pill=999px (concept-defining).
- Elevation: 3 tiers only — bg (page) < raised (cards) < surface (raised cards/inputs); sheets add scrim rgba(0,0,0,0.6) + radius-l. No shadows except sheet scrim separation.
- Scrim: rgba(0,0,0,0.6); borders 1px --ei-line.

## State coverage (Blueprint 1F → frame)
Home: populated + first-run (no provider) chip states · Spark: populated run / busy / error / first-run / budget-reached · Library: populated / fetching / failed+retry / empty · Files: populated / root-warning / no-root denied / empty folder / transfer progress · Settings: list / add / detail / destructive-confirm · Brain: consent unset-granted-denied / empty / corrupt status / populated · Splash ✓ · Offline banner + loading skeletons in States frame.
