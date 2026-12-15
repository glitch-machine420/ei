# ei control scale (G7 item 8)

Heights: `--ei-ctrl-h-sm` 40 (compact row actions: `.ei-btn-sm`, `.ei-file-op`,
`.ei-lib-op`, `.ei-crumb`) · `--ei-ctrl-h` 48 (default buttons) ·
`--ei-ctrl-h-lg` 56 (`.ei-btn-lg`, primary CTA).

Radius: one family from tokens — buttons use `--ei-radius-m` (14px); the old
999px pill is retired for controls. Focus ring: 2px `--ei-accent`,
offset 2. States: pressed (`:active` translateY 1px + brightness 1.15 —
purely perceptual, disabled under prefers-reduced-motion), disabled
(opacity 0.5 + pointer-events none), focus-visible ring. Hover: n.a. (touch).

Variants:
- primary `.ei-btn-primary` — accent fill, accent-ink text, weight 600
- secondary `.ei-btn` — surface fill, line-strong border
- ghost `.ei-btn-ghost` — transparent, muted text (dismissals/cancels)
- danger `.ei-btn-danger` — danger outline (keeps destructive visible but calm)

Converted components (G6-LEDGER): all `.ei-btn` users — spark approve/reject/run,
settings actions/close, files sheet buttons + row-menu, library sheets/undo,
build chip; `.ei-file-op`/`.ei-lib-op`/`.ei-crumb` at 40px scale.
