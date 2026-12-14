# ei — Handoff

Updated: 2026-12-14. Read this first when resuming; then `PROGRESS.md`, `DECISIONS.md`,
`BLUEPRINT.md`, `STANDING_RULES.md`.

## State

- `gate-e0`, `gate-e1`, `gate-e2`, `gate-e2b` have passed with evidence.
- PROGRESS total: 39% (E2 holds 11 of 12 points; one point withheld for the USB hardware proof).
- Gate APK at E2b: `artifacts/ei-twin-6b2bd4a4472f.apk`,
  sha256 `ae8a837d478243c033b4d56858de2de147dea4060a82f76f471784909bddacdc`,
  built from `6b2bd4a4472f638b884f5f375d6efd0ea52bb51f`.
- Branch: `phase/e1b-providers` (continuing the run with E1b after `phase/e2b-workspace-gaps`).

## Done in E2b

- Broad-root detection (`src/workspace/rootguard.ts`), native `inspectRoot`, warning + confirm UI.
- Copy/move with destination browser, conflict sheet, progress, cancel, summary; atomic temp+rename.
- Folder trash with `index.json`, restore, confirmed purge, inside-trash verification.
- Pause/resume when the root disappears; temp document deleted while paused.
- `docs/ei/RELEASE_GATES.md`; `__EI_DEBUG__` build flag; release-bundle hook test.
- Device harness: `scripts/device-check.sh`, longer eval timeout, resilient serial detection.

## Next task

E1b — provider settings (native Keystore + native HTTP, providers UI, fake-server device proofs,
canary scan). Then E3 — brain v1.

## Open owner asks (one batched message)

1. If you have a USB drive, plug it into the phone (pause until asked): the E2/T5 checks are the
   only unverified items and they need the physical unplug/replug event.
2. Enter a real key for any one provider in Settings → Providers, tap Validate, and report what
   it shows (do not send the key).

## Device state

- Pixel 8a `43161JEKB05998`. The wired transport drops and returns with the cable; the wireless
  transport has been stable. Scripts pick a wired device first, otherwise the first available.
- Root is `/Documents` (internal) and is acknowledged as a broad root.
- `com.ei.agent.test` (twin) installed; release variant built unsigned for the hook scan only.
- `ei-home/` exists with `brain`, `library`, `traces`, `canopy`, `trash`.
- Leftover fixture: `ei-home/trash/1797234330564-ei-trash-proof.txt` (the E2 trash proof item).
