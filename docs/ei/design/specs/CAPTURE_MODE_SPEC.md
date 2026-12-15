# Capture mode spec (V5d-i) — look-independent

Deterministic regression captures replacing D0's masked pixel-diff for the
new UI (D-041). Goal: two runs of the same state produce bit-identical
screenshots, so diffs are exact-zero without masks.

## Deterministic capture mode contract

A capture build/run MUST provide, behind a dedicated build flag
(`EI_CAPTURE=1`, twin-only, never in release):

- **Fixed stamp**: build stamp renders a constant (e.g. `capture`) —
  no HEAD hash, no timestamp, no `+dirty`.
- **Fixed clock**: all times render from a seeded clock (default epoch
  2026-01-01T00:00:00Z); relative times ("2h ago") derive from it.
- **Seeded data**: each screen/state has a seed packet (T4) loaded before
  capture: providers, library items (with frozen addedAt), files listing,
  brain records, spark conversation — byte-identical stores per run.
- **Animations off**: CSS transitions/animations disabled; spinners frozen
  or hidden; blinking caret off; scrollbars hidden during capture.
- **System bars in demo mode**: Android demo mode (status bar static:
  full battery, fixed time, no notifications) OR capture the WebView
  content only (CDP Page.captureScreenshot with fromSurface) — pick ONE
  mechanism per capture set and record it; never mix.
- **Fixed viewport**: 1080×2400 CSS-scaled, DPR recorded; device rotation
  portrait unless the state declares landscape.
- **Pointer parked**: no native pointer visible (capture via CDP surface,
  not screencap, to exclude cursor artefacts seen in D0-018).

## Golden set

- One golden screenshot per (feature × required state) from
  FEATURE_REGISTRY_SPEC, stored under `docs/ei/design/goldens/`.
- Each golden has a sidecar JSON: {feature, state, seedPacket, viewport,
  captureMode, gitHead}.
- Diff rule: exact-zero pixel equality (no tolerance, no masks). A diff
  fails with the differing-pixel count + bbox (pixel-diff.py reused in
  coordinate-only mode, masks empty).
- Goldens regenerate only via explicit `make-goldens` runs reviewed like
  code (diff shown in PR); never auto-blessed.

## Seed packets

JSON stores per feature (providers/library/brain/workspace/spark),
versioned (`packetVersion`), loaded through the same code paths as real
data (no capture-only render branches). Server-dependent states use the
fake server (scripts/fake-provider.mjs) with fixed bodies.

## Failure handling

Capture-mode breakage (nondeterminism detected: two consecutive captures
differ) fails the gate loudly with the first differing capture pair kept
as evidence. Determinism is itself tested nightly/on-gate.
