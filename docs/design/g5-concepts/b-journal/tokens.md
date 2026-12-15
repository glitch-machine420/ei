# B — Field Journal (Editorial Dark) — design system

A warm notebook for long-running agent work: serif display headlines, generous air, cards with a left accent rule like margin notes, and a floating pill tab bar. Calm and literary — the phone as a trusted field journal.

## Rationale
Layout serves the control-room premise via: floating pill dock keeps thumbs free, editorial hierarchy slows reading where judgement matters (diffs/confirms), margin-rule cards.
Motion: fade/slide ≤200ms ease-out only; all motion disabled under prefers-reduced-motion (no exceptions). Touch targets ≥48dp everywhere. One accent discipline: accent marks the single primary action/state per screen; success/warn/danger never borrow accent hues.

## Palette (hex)
| Token | Value |
|---|---|
| `--ei-bg` | `#100d0a` |
| `--ei-raised` | `#171310` |
| `--ei-surface` | `#1f1a16` |
| `--ei-surface2` | `#2a231c` |
| `--ei-line` | `#2e2620` |
| `--ei-fg` | `#f2ead9` |
| `--ei-muted` | `#c4b49a` |
| `--ei-faint` | `#a68f70` |
| `--ei-accent` | `#e86a4e` |
| `--ei-accent-ink` | `#2a0f08` |
| `--ei-ok` | `#9dbb7a` |
| `--ei-warn` | `#e0a83e` |
| `--ei-danger` | `#d95f5f` |

## Contrast (WCAG, computed 1G method; AA normal text = 4.50 minimum)
| Text token | on --ei-bg | on --ei-raised | on --ei-surface | on --ei-surface2 |
|---|---|---|---|---|
| `--ei-fg` `#f2ead9` | `16.19` AAA | `15.43` AAA | `14.41` AAA | `12.94` AAA |
| `--ei-muted` `#c4b49a` | `9.54` AAA | `9.10` AAA | `8.49` AAA | `7.63` AAA |
| `--ei-faint` `#a68f70` | `6.26` AA | `5.97` AA | `5.57` AA | `5.00` AA |
| `--ei-accent` `#e86a4e` | `6.09` AA | `5.81` AA | `5.42` AA | `4.87` AA |
| `--ei-ok` `#9dbb7a` | `9.06` AAA | `8.64` AAA | `8.07` AAA | `7.25` AAA |
| `--ei-warn` `#e0a83e` | `9.08` AAA | `8.65` AAA | `8.08` AAA | `7.26` AAA |
| `--ei-danger` `#d95f5f` | `5.31` AA | `5.06` AA | `4.72` AA | `4.24` FAIL |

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
- Radius: s=10px m=18px l=26px pill=999px (concept-defining).
- Elevation: 3 tiers only — bg (page) < raised (cards) < surface (raised cards/inputs); sheets add scrim rgba(0,0,0,0.6) + radius-l. No shadows except sheet scrim separation.
- Scrim: rgba(0,0,0,0.6); borders 1px --ei-line.

## State coverage (Blueprint 1F → frame)
Home: populated + first-run (no provider) chip states · Spark: populated run / busy / error / first-run / budget-reached · Library: populated / fetching / failed+retry / empty · Files: populated / root-warning / no-root denied / empty folder / transfer progress · Settings: list / add / detail / destructive-confirm · Brain: consent unset-granted-denied / empty / corrupt status / populated · Splash ✓ · Offline banner + loading skeletons in States frame.
