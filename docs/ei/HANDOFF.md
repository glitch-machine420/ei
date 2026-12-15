# ei — Handoff

Updated: 2026-12-14. Read this first when resuming; then `PROGRESS.md`, `DECISIONS.md`,
`BLUEPRINT.md`, `STANDING_RULES.md`.

## State

- `gate-e0`, `gate-e1`, `gate-e2`, `gate-e2b`, `gate-e1b` have passed with evidence.
- PROGRESS total: 38% (E2 holds 11 of 12 points for the USB hardware proof; E1 holds 17 of 18
  until a real provider key validates a real endpoint).
- Gate APK at E1b: `artifacts/ei-twin-eeb3c2042084.apk`,
  sha256 `3f3aff101759632e6c7e604982e326d1f1f36f70314e9c64e463726a4392d6b0`,
  built from `eeb3c2042084aed3c469a72ab32d0c08f763ced2`.
- Tests: 150 across 9 files, green. Typecheck clean.
- Branch: `phase/e1b-providers`.

## Done in E1b

- `EiKeysPlugin.java`: AES-256-GCM key inside the Android Keystore, per-provider alias,
  `saveKey` / `keyInfo` (saved + last4) / `deleteKey`, and a native `httpGet` that attaches the
  key header itself. https-only except loopback in a debug build; a URL carrying `key=` is refused.
- `network_security_config.xml`: cleartext allowed for loopback only.
- `registry.ts` (specs, model parsing, error classification, redaction, capability sources),
  `store.ts` (sanitised records, model cache with 30-minute TTL, active model label),
  `validate.ts`, `keys.ts`, `debug.ts` (`__eiProviders`).
- `ui/settings.ts`: providers list, add, validate, model search/refresh/pick, capability badges,
  mic gating, delete-with-confirm; header model chip; home `providers: N` chip.
- `scripts/fake-provider.mjs`, `scripts/checks/e1b-matrix.js`, `scripts/checks/e1b-ui.js`.
- `capacitor.config.json`: bridge logging disabled so plugin payloads never reach logcat.
- `tests/provider-logs.test.ts`: fails if bridge logging returns or the native plugin logs.

## Next task

E3 — brain v1 (memory, DNA, world graph, evidence gate, context assembler shadow). Not started.
Re-read BLUEPRINT/PROGRESS/DECISIONS/HANDOFF before starting, and re-derive the task list rather
than trusting this file.

## Open owner asks (one batched message)

1. If you have a USB drive, plug it into the phone (pause until asked): the E2/T5 checks are the
   only unverified items and they need the physical unplug/replug event.
2. Enter a real key for any one provider in Settings → Providers, tap Validate, and report what it
   shows (do not send the key). This is what would move E1 from 17 back to 18 and prove a live
   model list.

## Device state

- Pixel 8a `43161JEKB05998`. The wired transport drops and returns with the cable; the wireless
  transport (`adb-43161JEKB05998-gdQbKt._adb-tls-connect._tcp`) has been stable and holds
  `adb reverse` through a whole run — prefer it for provider checks:
  `W=adb-43161JEKB05998-gdQbKt._adb-tls-connect._tcp; adb -s $W reverse tcp:8787 tcp:8787`.
- The app is left with **no providers configured** and no test key on the phone (E1B-013).
- Root is `/Documents` (internal) and is acknowledged as a broad root.

## Gotchas worth knowing

- `scripts/device-check.sh` picks a wired device first; pass `EI_DEVICE=$W` to force wireless.
- The fake provider server must be running (`node scripts/fake-provider.mjs 8787`) and the reverse
  tunnel re-created whenever the USB transport flaps; a missing tunnel shows up as a `network`
  verdict, not as a script error.
- `bash scripts/android-build.sh` refuses a dirty tree; build after committing, not before.
