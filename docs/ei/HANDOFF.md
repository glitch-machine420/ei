# ei — Handoff

Updated: 2026-12-16 (resume run). Read this first when resuming; then
`PROGRESS.md`, `DECISIONS.md`, `BLUEPRINT.md`, `STANDING_RULES.md`, and
`docs/ei/UNIFIED_AUDIT.md` (the current roadmap).

## State

- Branch: `feature/ei-redesign` (103+ commits ahead of master, 0 behind;
  master is at integrated-e4 `0c4c71b`). Pushed to origin.
- Gates passed with evidence: `gate-e0`, `gate-e1`, `gate-e1b`, `gate-e2`,
  `gate-e2b`, `gate-e3a`, `gate-e3b`, `gate-e4a`, `gate-e4b`, `gate-d0-final`,
  `gate-u0`, `gate-g2`, `gate-g3`, `gate-g4`, `gate-g6`, `gate-g7`.
- Tests: **415 passed, 0 skipped, 36 files**; typecheck clean (W0-001).
- PROGRESS total: **61%** (weights unchanged; RD/W0 sections appended).

## Done since the D0 handoff (2026-12-15 → 2026-12-16)

- Design Program U0/V-tracks, G2–G7.5 UI program, RL relook opened
  (OWNER-PASS withdrawn, D-043), Product Atlas (AT), brand mark native
  assets (BR, D-044).
- Redesign steps 1–7 implemented from `docs/ei/design/mocks/` per
  `BUILD_PROMPT.md` (tokens/themes, spark, files, library, settings,
  copy/a11y sweep) + follow-up fixes up to `a156c33`.
- Six-audit consolidation written: `docs/ei/UNIFIED_AUDIT.md` — agent is
  currently one stateless call; Wave 0 = last-mile wiring (0.1–0.8),
  Wave 1 = loop primitive + tools + persistence + reactive UI.
- Resume run (W0): fixed escape-lint regression from `a156c33` (W0-001);
  Wave 0.4a ask-mode plan gate (W0-002); committed the 230 previously
  untracked evidence/check files and mocks/audit (W0-003).

## Next task

Wave 0 in audit order, tests first, one commit per item:
0.2 gateFinalMessage wiring → 0.3 trace consent + durable sink →
0.5 two-step provider setup → 0.6 streaming render → 0.8 micro-fixes →
0.7 prune/truth. 0.4b/c (restored-session read-only, approve-all) rides
along with 0.2/0.6 spark work.
**0.1 memory injection live is BLOCKED on an owner GO** (see below).

## Open owner asks (batched)

1. GO or NO-GO: turn memory injection / context.v2 ON for real
   (UNIFIED_AUDIT 0.1: ship at n=1 behind kill switch + Brain inspector,
   retiring the n≥30 sealed-set gate). Until then it stays OFF.
2. Real provider key typed in-app by owner (device happy-path proof).
3. Physical USB-drive round trip; real browser share-sheet tap-through.
4. Themed-icon toggle check on Pixel launcher (BR-004).

## Device state

- UNVERIFIED this run: no device touched on 2026-12-16 resume.
- Last recorded (2026-12-15): Pixel 8a, wireless adb; twin installed from
  earlier builds; Library holds proof items lib-0001..lib-0004. Re-verify
  before any device claim.
