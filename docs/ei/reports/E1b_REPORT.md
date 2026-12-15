# E1b — Provider settings: report

Date: 2026-12-14. Branch `phase/e1b-providers`. Tag `gate-e1b` at the evidence commit.
Gate APK: `artifacts/ei-twin-eeb3c2042084.apk`,
sha256 `3f3aff101759632e6c7e604982e326d1f1f36f70314e9c64e463726a4392d6b0`,
built from clean tree `eeb3c2042084aed3c469a72ab32d0c08f763ced2`; installed APK pulled and
sha-compared (E1B-015); build stamp in the app equalled HEAD.

## What this phase delivered

| Area | Result | Evidence |
|---|---|---|
| Key storage | `EiKeysPlugin` encrypts each key with an AES-256-GCM key held in the Android Keystore (per-provider alias, `KeyGenParameterSpec`), writes ciphertext blobs into app-private storage. The bridge exposes `saveKey`, `keyInfo` (saved + last4) and `deleteKey`; there is no method that returns key material. | E1B-005, E1B-008; `tests/provider-logs.test.ts` |
| Key entry | Keys are typed on the phone only, in a masked field on the Settings → Add provider screen. After saving, the screen shows `saved ····0000`, never the key. | E1B-018, `evidence/device/e1b-providers-masked.png` |
| Request path | TypeScript builds the request (URL, headers, timeout); the native side attaches the key to the header and performs the GET. The URL is rejected if it carries a `key=`/`api_key=` parameter, so a key never travels in a URL. Native rejects non-`https` unless the build is debug **and** the host is loopback; the TS layer mirrors that rule. | E1B-016 (all 11 states), `tests/providers.test.ts` |
| Validation | One `GET` of the provider's model list, never a POST with an empty body. Per-provider request shape: OpenAI/OpenRouter/custom `${base}/models`; Anthropic `${base}/v1/models` + `anthropic-version: 2023-06-01`; Gemini `${base}/v1beta/models` + `x-goog-api-key`. | E1B-016 (`anthropic`, `gemini`) |
| Honest error classes | `valid`, `bad-key` (401/403), `rate-limited` (429), `provider-error` (5xx), `malformed` (non-JSON body or a model list with nothing usable), `network` (timeout/refused). The message the owner sees names the class and, where the provider said something, quotes it. The key is redacted out of any echoed provider text. | E1B-016; `tests/provider-validate.test.ts` |
| Models | Live model list with search, refresh, a default-model pick and a 30-minute cache under its own storage key. The header chip shows the real model that would run; `mock` appears only in a debug build with no provider. | E1B-018 (`3 models`, `headerChip: gpt-4o`) |
| Capabilities | Text/image/STT badges carry a source (`api`, `table`, `unknown`); `unknown` is rendered as `· unknown` and is never treated as supported. The microphone is hidden with a "no speech-to-text" explanation when STT is unknown. | E1B-018, screenshot |
| Providers UI | List, add (kind, name, base URL, key), detail (validate, refresh models, delete with confirm), active provider, delete cleans the record, the cache and the key blob. | E1B-018 |
| Home screen honesty | The home status chip reads `providers: none` / `providers: N`, and the release note now names what this build ships. | E1B-018 (`providersChip`, `providersChipAfterDelete`) |

## Validation matrix (fake provider server, on the device)

E1B-016, `scripts/checks/e1b-matrix.js`, base `http://127.0.0.1:8787` over `adb reverse`:

| scenario | state | http | models |
|---|---|---|---|
| `valid` | valid | 200 | 3 |
| `badKey401` | bad-key | 401 | 0 |
| `forbidden403` | bad-key | 403 | 0 |
| `rateLimited429` | rate-limited | 429 | 0 |
| `server500` | provider-error | 500 | 0 |
| `malformedHtml` | malformed | 200 | 0 |
| `emptyModels` | malformed | 200 | 0 |
| `timeout` (3 s budget, 6 s server) | network | — | 0 |
| `slowButOk` (8 s budget, 1.5 s server) | valid | 200 | 3 |
| `anthropic` | valid | 200 | 3 |
| `gemini` | valid | 200 | 1 |

The same run reports `canaryInResults: false` and `keyNeverReturned: true`.

## Canary scan

`sk-ei-CANARY-0000` appears only in the test and device-check scripts, where it is the input
value, plus two test assertions that grep for it in output (E1B-014). `dist/`, `artifacts/` and
the installed app's data directory contain no plaintext copy.

**A real leak was found and fixed.** The first scan (E1B-014) counted 16 logcat hits: Capacitor's
bridge logs every plugin call with its full payload at verbose level, so `saveKey` wrote the raw
key into logcat. `capacitor.config.json` now sets `android.loggingBehavior: "none"`, the native
plugin contains no logging call at all, and `tests/provider-logs.test.ts` fails if either changes.
Re-scan after the fix (E1B-017): 0 canary hits, 0 key-shaped hits, 0 bridge payload lines in a
365-line log that covers the whole matrix run.

## Checks run

- `npm run typecheck` — 0.
- `npm test` — **150 tests, 9 files, all passing**. New this phase: 39 provider/registry, 10
  validation, 3 log-hygiene, plus the release-hook test now covering `__eiKeys` and `__eiProviders`.
- Device: `bash scripts/device-install.sh e1b-final` (E1B-015), matrix (E1B-016), UI flow
  (E1B-018), canary scan (E1B-014, E1B-017), screenshot of the saved key.

## Defects found and fixed during the phase

1. **Keys in logcat** (above) — the most serious finding of the phase.
2. The TS base-URL guard refused the loopback fake provider even in a debug build, so the first
   matrix run returned `refused · base URL must use https` for all 11 scenarios (E1B-003). TS now
   mirrors the native rule and a test pins both sides.
3. A native header-map type error stopped the first device build (`c966487`).
4. The home screen's `providers: none` chip was static markup and kept contradicting a saved
   provider; it now reports the real count (`d053b70`), proven by E1B-018.
5. The `adb reverse` tunnel dies with the wired USB transport mid-run, which produced one honest
   false negative (E1B-011: `network · no connection to the provider` on a good build). The run
   was repeated on the stable wireless transport (E1B-012) and the failed run is kept in the
   ledger, not deleted.

## UNVERIFIED / carry-forward

- **No real provider key has ever been used.** Every provider request in this phase went to the
  local fake server. Whether a real OpenAI/Anthropic/Gemini/OpenRouter key validates depends on
  the owner typing one in Settings → Providers and tapping Validate. No paid completion was
  attempted in this phase, by design.
- Live model lists are therefore only proven against the fake server's fixtures, including the
  per-provider URL/header shapes; a provider that changes its list schema (or an account whose
  key can list nothing) could still surprise us.
- TLS failures are classified as `network` (no separate TLS class was proven on hardware).
- The model cache's 30-minute expiry is unit-tested, not observed end to end on a device.
- Anthropic and Gemini were exercised through the same fake server, not their real endpoints.

## Honest notes

- Ledger ids `E1B-002` and `E1B-004` are missing. `E1B-002` was an install run interrupted
  mid-`adb pull`; its output file exists but is truncated before the sha comparison and the
  evidence runner never appended a row. `E1B-004` was never run. Ids were **not** renumbered to
  close the gap — the ledger keeps its history. The E1B set is 16 rows, `001, 003, 005…018`.
- Several E1B rows are superseded runs on earlier commits (E1B-006/007 on `3029f5c`, E1B-009/010
  on `d053b70`, E1B-011/012 on `d053b70`). They are retained because deleting a run that failed
  would be dishonest; the gate proof is E1B-015/016/017/018 on the gate APK.
- The device-check scripts used for the screenshot and cleanup (`/tmp/e1b-shot-open.js`,
  `/tmp/e1b-purge.js`) live outside the repo; they drive the same UI the owner uses, and the
  cleanup run (E1B-013) confirms the phone was left with `providers: none`.
- The phone's log buffer contains the pre-fix leak up to the point it was cleared; the buffer was
  cleared before the post-fix matrix run, and E1B-017 is the measurement on the fixed build.
