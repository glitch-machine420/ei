# ATTACH-3 Report: Equivalence + on-device checklist — BLOCKED (host app swapped out)

Date: 2026-11-25 | Base: `main` @ `04ca59d` (working tree, dirty) | Package: com.spacediver.agent.test (twin)
Device: Pixel 8a (Android 17), serial `192.168.1.168:39015`

## 1. Status: BLOCKED — STOP invoked (flag stays OFF everywhere)

ATT-3 was started on the owner-provided device. The twin build was built and
installed byte-for-byte, but the run **STOPPED** at ATT-3.1 because the
equivalence harness cannot run against the current app and §9.9 step 1 cannot
pass. Root cause is a working-tree change to `app/public/preview.html` that
swapped the entire host application out from under the ATT-2 wiring. **The flag
`think_tank.enabled` was never turned on** (it is still OFF in source and there
is no runtime flag store in the current app to turn on).

## 2. Twin build + install (DONE, verified)

```
$ (app) npm run build                         # vite build OK (60 modules), stamp OK
$ (app) CAP_APP_ID=com.spacediver.agent.test npx cap sync android   # OK
$ (app/android) ./gradlew assembleTwin        # BUILD SUCCESSFUL in 4m 8s
$ adb -s 192.168.1.168:39015 install -r app/android/app/build/outputs/apk/twin/app-twin.apk
Success
```
- Built APK: `app/android/app/build/outputs/apk/twin/app-twin.apk`
  sha256 `7491340d67d0039c8a2f62da3cf007796b0e2b49fe82074900e16411d4addb06`
- Installed path: `/data/app/~~HeJWNBN5eLxXDDxI3f75Hw==/com.spacediver.agent.test-EkMumzDrYMQayFL0UhChjQ==/base.apk`
- Pulled-back sha256 **matches the built sha** → install is byte-for-byte.
- No build-config files were edited; build outputs are untracked.

## 3. ATT-3.1 equivalence (flag OFF) — CANNOT PRODUCE (harness stale)

Ran the owner's scripts read-only:
```
$ node scripts/verify-home-parity.mjs
Error: ready timeout /preview.html   (waits for [data-testid="bottom-dock"],
                                       [data-testid="home-screen"],
                                       [data-testid="composer-info-strip"])
$ node scripts/verify-transplant.mjs
Error: Ready condition not met for /preview.html
```
Full log: `docs/think_tank/reports/screens/att3-parity-run.txt`.

**Why:** both scripts wait on `data-testid` hooks that are injected at runtime by
`app/public/matey-design.js`. The current `app/public/preview.html` no longer
loads `matey-design.js` (or `matey-flags.js`, or the agent runtime). It loads a
single new self-contained controller, `app/public/matey-sd.js`, which contains
**zero** `data-testid` attributes and never defines `window.SDFlags` /
`window.SDDesign` / `window.SDThinkTank`.

Verified on the device itself (debuggable twin WebView via CDP, `https://localhost/preview.html`):
```json
{ "hasSDFlags": false, "hasSDDesign": false, "hasSDThinkTank": false,
  "testidCount": 0, "scriptSrcs": ["https://localhost/matey-sd.js?v=7f2b9534"] }
```
Evidence: `docs/think_tank/reports/screens/att3-device-dom-evidence.json`,
screenshot `docs/think_tank/reports/screens/att3-device-current-sd-app.png`.

This is **not** an ATT-2 flag-OFF behavioral regression. The ATT-2 edits are
guarded no-ops when the flag is OFF, and the current app does not load the ATT-2
files at all. The failure is that the owner's uncommitted `preview.html` change
(HEAD loaded `matey-flags.js` + `matey-design.js` + `matey-agent-runtime.js` +
`matey-agent-bundle.js`; the working tree loads only `matey-sd.js`) removed the
host the parity scripts and the Think Tank flag were written against.

## 4. §9.9 on-device checklist — NOT STARTED (step 1 pre-empted)

Step 1 is "Settings → Think Tank exists; master switch and Review level work."
The current app has no `window.SDFlags`, no Think Tank settings, and no
`matey-flags.js`, so step 1 cannot pass. Per the ATT-3 stop rule ("any §9.9 step
fails") the checklist was not attempted. The flag was not enabled (there is no
runtime flag store to enable).

## 5. Decisions needed from the owner

The ATT-2 wiring targets the pre-redesign host (`matey-design.js` stack). The
working tree's `preview.html` now boots the new `matey-sd.js` app instead. To
run ATT-3 one of these is required:

- **(A) Build the twin from the host the ATT-2 wiring targets** — i.e. a tree
  whose `preview.html` loads `matey-flags.js` / `matey-design.js` / the agent
  runtime (the committed HEAD shape). This does NOT require reverting the owner's
  `matey-sd.js` work; it only affects which entry the twin boots.
- **(B) Re-target ATT-2/ATT-3 onto `matey-sd.js`** — port the flag registration
  and hook wiring into the new controller (a code change, new attach scope).
- **(C) Confirm the `preview.html` swap is intentional** and that Think Tank is
  expected to ship inside `matey-sd.js`; if so ATT-2 must be redone against it.

Until one is chosen, the flag stays OFF everywhere and ATT-3 is blocked.

## 6. Footprint
- Edited: `docs/think_tank/RECON_CONFLICTS.md` (C3 resolved, C4 resequenced),
  this report, and evidence under `docs/think_tank/reports/screens/`.
- No tracked app/runtime/build files edited. Flag OFF in source; never enabled.