# E2b — Workspace gaps: report

Date: 2026-12-14. Branch `phase/e2b-workspace-gaps`. Tag `gate-e2b` at the evidence commit.
Gate APK: `artifacts/ei-twin-6b2bd4a4472f.apk`,
sha256 `ae8a837d478243c033b4d56858de2de147dea4060a82f76f471784909bddacdc`,
built from clean tree `6b2bd4a4472f638b884f5f375d6efd0ea52bb51f`; installed APK pulled and
sha-compared (E2B-028); build stamp in the app equalled HEAD.

## What this phase closed

| Task | Result | Evidence |
|---|---|---|
| T0 state check + backup | HEAD `d10f68d`, clean tree, tags e0/e1/e2 present, PROGRESS 38%, installed APK sha == gate-e2 build sha. Backup of `artifacts/` + `git bundle --all` to `/home/prp/Documents/Backups/ei/2026-12-14/` with `SHA256SUMS.txt`, bundle verified. | E2B-001, E2B-002 |
| T0 standing rules | Saved verbatim to `docs/ei/STANDING_RULES.md`. | — |
| T1 root safety | Native `inspectRoot` counts direct children (cap 500) and reports `volumeRoot`; `assessRootBreadth` flags top-level container names, volume roots, nameless folders and ≥60 entries; the UI warns, names each reason, withholds the file list, requires "use this folder anyway" once per root uri, then shows a standing notice. 11 unit tests over fake roots. Device: warning shown on the real `Documents` root, list withheld, confirm → list + notice. | E2B-007/010/032 (unit: `tests/workspace-rootguard.test.ts`) |
| T2 move/copy UI | Per-row copy/move, destination browser (folders only, navigable), conflict sheet ("ei never overwrites silently"), progress bar from `copyProgress`, cancel, result summary, scope guard on both ends, refusal to copy a folder into its own subtree or onto its own path. Device: 14000-byte copy byte-identical, `ECONFLICT` left the destination intact, overwrite only on explicit choice, move removed the source, cancel during a pause left no partial. | E2B-012, E2B-033 |
| T3 directory trash | Folders and files go to `ei-home/trash/<millis>-<name>` with an `index.json` entry; restore returns the tree with contents; purge requires `confirm:true`; `../ei-home`, `index.json` and `ei-home` itself are refused. Device: folder trashed, restored with nested content, re-trashed, purged; 4 refusals observed. | E2B-018, E2B-034 |
| T4 USB-disconnect pause | Copy writes `.ei-part.<millis>-<name>` and renames after flush; when the root stops answering the temp document is deleted, `paused` is emitted and the UI shows "External drive disconnected. Operation paused."; reconnect restarts the copy; cancel during the pause leaves nothing. Device: `paused → resumed → done`, destination empty during the pause, 2 MiB identical afterwards, elapsed 5.6 s for a 5 s outage; UI proof + screenshot while paused. | E2B-016, E2B-035 (bridge), E2B-037 + `evidence/device/e2b-pause-ui.png` (UI) |
| T5 USB drive | **UNVERIFIED.** No volume attached: `sm list-volumes all` shows only `private` and `emulated;0`, and `/storage` has no removable mount. | E2B-038 (probe) |
| T6 test hooks | `__EI_DEBUG__` is a build constant; `window.__eiWorkspace` sits behind it; `docs/ei/RELEASE_GATES.md` lists every hook and the native `debugSimulateUnavailable` seam (gated on `BuildConfig.DEBUG`). `tests/release-hooks.test.ts` builds both variants: the hook is present in the debug bundle and absent from the release bundle — and the test fails if a listed hook disappears from debug. Release variant built end to end (unsigned APK) and its packaged bundle searched: no hook names. | E2B-019, `tests/release-hooks.test.ts` |

## Checks run

- `npm run typecheck` — 0 (E2B-030).
- `npm test` — 98 tests, 6 files, all passing (E2B-029). New: 19 root-breadth, 20 transfer, 2 release-hook.
- Device: `bash scripts/device-install.sh e2b-gate` (E2B-028), plus the four device checks above.

## Defects found and fixed during the phase

1. A cancelled copy left `copyCancelled=true`, so the *next* trash/restore copied zero bytes. Both
   operations now clear the flag and verify the byte count, refusing rather than silently
   creating empty files.
2. `BuildConfig` was not generated (AGP 8 default), so the native seam did not compile; enabled
   `buildFeatures { buildConfig true }`.
3. Trash listings showed SAF's meaningless directory `length()` (3452) instead of the recorded
   byte count.
4. The Files screen kept a stale listing when re-entered; it now re-reads the folder on mount.
5. The UI allowed "copy here" into the source's own folder; the scope guard now refuses it.
6. `device-install.sh` crashed (exit 1, no output) when only a wireless adb transport existed —
   a `grep` with no match under `pipefail`. Fixed; also `uiautomator` timeouts degrade to the
   CDP dump, and `device-eval.mjs` allows 90 s for pause tests.

## UNVERIFIED / carry-forward

- **USB drive on hardware** (T5): pending checks are exactly — pick the drive through the SAF
  picker; create `ei-home` on it; list, write, trash round trip and copy-with-progress on it;
  unplug during a copy to observe pause; replug to observe resume. The pause/resume *code path*
  is proven on internal storage using the twin-only seam, but the real unplug event is not.
- Real `paused` latency with a physical unplug (the seam pauses within one 64 KiB chunk).
- No release-signed APK: the release variant was built unsigned purely to prove the hook scan.

## Honest notes

- The brief said the ledger holds 43 rows; it holds 45 (14 E0 + 16 E1 + 15 E2), all unique and
  sequential. No rows were added, removed or renumbered to match the brief. Reported as a
  miscount rather than silently "fixed".
- One commit groups T1–T4 and T6 code, because they share the single native plugin file and the
  Files screen; the per-task commits that follow are evidence and fixes only.
- Two files outside the stated allowed paths were touched: `android/app/build.gradle` (to enable
  `BuildConfig`) and `scripts/*` (device harness). Both are recorded in D-021 and noted here.
