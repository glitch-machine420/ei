#!/usr/bin/env python3
"""contrast-check.py — WCAG 2.1 AA contrast gate for the "e"i redesign.

Self-contained (no dependencies). Checks every foreground/background pair the
UI actually uses, per theme, including alpha-composited tints (status strips,
diff line backgrounds). Acceptance gate for BUILD_PROMPT.md §8 item 1:
60/60 pairs >= 4.5:1, zero failures.

Usage:  python3 contrast-check.py
Exit 0 = all pass, exit 1 = any failure. Extend the PAIRS table whenever a
token or a new colour usage is added to the app.
"""
import sys

def lum(h):
    h = h.lstrip('#')
    r, g, b = (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

def comp(tint, alpha, base):
    """Composite an rgba tint over an opaque base, per sRGB channel."""
    t, b = tint.lstrip('#'), base.lstrip('#')
    return ''.join(
        '%02x' % round(int(t[i:i+2], 16) * alpha + int(b[i:i+2], 16) * (1 - alpha))
        for i in (0, 2, 4))

def cr(a, b):
    la, lb = lum(a), lum(b)
    if la < lb:
        la, lb = lb, la
    return (la + 0.05) / (lb + 0.05)

# Themes = the token blocks in BUILD_PROMPT.md §2. Keep in sync.
THEMES = {
    'obsidian (default)': dict(
        screen='#0e0e10', surface='#161619', surface2='#1e1e22',
        fg='#f0ede4', muted='#aaa69d', faint='#8a867f',
        cream='#ecd9a0', creamdim='#cbb878', pink='#f0a8c0', pinkdeep='#e88ba4',
        creamink='#191307', fill='#ecd9a0',
        pink_tint=('#f0a8c0', .04), ok_tint=('#ecd9a0', .05)),
    'manuscript': dict(
        screen='#f6f1e6', surface='#efe8d7', surface2='#e6dcc6',
        fg='#292317', muted='#665c49', faint='#6a6250',
        cream='#7d5a12', creamdim='#6f4f0e', pink='#a34357', pinkdeep='#8f3245',
        creamink='#241b06', fill='#c9a349',
        pink_tint=('#a34357', .05), ok_tint=('#7d5a12', .05)),
    'juniper': dict(
        screen='#0c130f', surface='#131d17', surface2='#1a271f',
        fg='#e9efe6', muted='#a4b1a5', faint='#7a897e',
        cream='#cfe3a8', creamdim='#a9bd80', pink='#e8a87c', pinkdeep='#d98060',
        creamink='#182310', fill='#cfe3a8',
        pink_tint=('#e8a87c', .05), ok_tint=('#cfe3a8', .05)),
}

def pairs(t):
    pt = comp(*t['pink_tint'], t['screen'])
    ot = comp(*t['ok_tint'], t['screen'])
    return [
        ('fg/screen',            t['fg'],      t['screen']),
        ('fg/surface',           t['fg'],      t['surface']),
        ('fg/surface2',          t['fg'],      t['surface2']),
        ('muted/screen',         t['muted'],   t['screen']),
        ('muted/surface',        t['muted'],   t['surface']),
        ('muted/surface2',       t['muted'],   t['surface2']),
        ('faint/screen',         t['faint'],   t['screen']),
        ('faint/surface',        t['faint'],   t['surface']),
        ('cream-accent/screen',  t['cream'],   t['screen']),
        ('cream-accent/surface', t['cream'],   t['surface']),
        ('cream-accent/surface2',t['cream'],   t['surface2']),
        ('cream-dim/screen',     t['creamdim'],t['screen']),
        ('cream-dim/surface',    t['creamdim'],t['surface']),
        ('pink/screen',          t['pink'],    t['screen']),
        ('pink/surface',         t['pink'],    t['surface']),
        ('pink/status-tint',     t['pink'],    pt),
        ('pink-deep/screen',     t['pinkdeep'],t['screen']),
        ('pink-deep/surface',    t['pinkdeep'],t['surface']),
        ('ink/on-accent-fill',   t['creamink'],t['fill']),
        ('cream/status.ok-tint', t['cream'],   ot),
    ]

def main():
    total = fails = 0
    for name, t in THEMES.items():
        ps = pairs(t)
        bad = [(n, cr(f, b)) for n, f, b in ps if cr(f, b) < 4.5]
        worst = min((cr(f, b), n) for n, f, b in ps)
        total += len(ps)
        fails += len(bad)
        print('%-20s %d/%d pass · worst pair: %s %.2f'
              % (name, len(ps) - len(bad), len(ps), worst[1], worst[0]))
        for n, r in bad:
            print('   FAIL %-24s %.2f' % (n, r))
    print()
    print('TOTAL: %d pairs, %d failures — %s'
          % (total, fails, 'GATE PASSED' if fails == 0 else 'GATE FAILED'))
    return 1 if fails else 0

if __name__ == '__main__':
    sys.exit(main())
