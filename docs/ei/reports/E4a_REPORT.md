# E4a — Library (VOTS) report

Branch `phase/e4-library` (from `gate-e3b`). Gate tag `gate-e4a`. Ledger ids `E4-001…E4-015`.
Spec: `docs/ei/LIBRARY_SPEC.md` — the VOTS redesign notes are **SPEC-MISSING** in
`docs/inherited/`; a minimal version is defined there for owner confirmation.

## What exists now

| Task | What was built | Evidence |
|---|---|---|
| T1 store | `src/library/{types,canonical,store}.ts`: item/folder schema, schema v2 migrations, canonical dedupe (strip `utm_*`/`fbclid`/`gclid`/fragment/trailing slash, sort params), credential redaction before storing, credential-looking URLs stored `private`, editable domain-tier map, metadata-only setting, delete/restore undo | `E4-010` |
| T2 share intake | `ShareActivity` translucent SEND `text/plain` receiver (`EXTRA_TEXT` capped 20 000 chars, malformed ignored), `EiSharePlugin`/`MainActivity` pending share + live listener, sheet with Saved, folder chip, preview row, optional take, Done/Undo; saves to last-used folder | `E4-013`, `E4-014`, screenshots |
| T3 fetch pipeline | Native `EiFetch` one-hop HTTP only (never WebView): https/http only, loopback/private/link-local/metadata + DNS check, no cookies/redirects, 10 s timeouts, 2 MB cap, content-type allowlist; JS `pipeline.ts` follows ≤5 redirects with loop detection and re-check per hop; login walls/credential URLs become `private`; metadata-only setting; WorkManager retry (charging, unmetered, battery not low, 3 attempts) writing results to app-private files | `E4-010`, `E4-014` |
| T4 Library page | Header (back, Library, search, settings), folder chips (All, General, others, +), one date-grouped list (Today/Yesterday/Earlier), cards with letter tile, domain/time, fetched title else domain (never from take), take quote block, tier badge, status dot (pulsing fetching, filled indexed, empty failed/retry), swipe left delete + Undo, swipe right move, long-press select, collapsed composer + clipboard `Save <domain>?`, pitch-black tokens; portrait + landscape screenshots | `E4-014`, `evidence/device/e4a-library-{portrait,landscape}.png` |
| T5 snapshot | Reuses E3 `exportSnapshot`/`importSnapshot` hash chain for `ei-home/library/`; tamper quarantines bad line and fails open to good prefix; numeric ordering of snapshot files; internal storage (SAF primary Documents) verified. USB stays UNVERIFIED (no drive attached) | `E4-014` (export 5, clean import 5, tampered import 5 + 1 quarantined) |
| T6 red team | `tests/library-redteam.test.ts`: 36 cases across URL/SSRF (localhost, 127.x, 10.x, 100.64, 169.254.169.254, 172.16, 192.168, IPv6, redirect rebinding/metadata, loop, >5 redirects), schemes (`javascript:`, `file:`, `data:`, `content:`), oversize bodies, disallowed content types, 401/403 + login redirects, hostile HTML/script/style/SVG/iframe/object/meta, favicon data/file refusal, excerpt cap, malformed intents, 500 duplicate flood, title spoofing, redaction in takes | `E4-010` |

## Tests and build

- `E4-009`: `npm run typecheck && npm test` — exit 0; **324 passed, 0 skipped, 22 files**.
- `E4-010`: focused `tests/library-core.test.ts` + `tests/library-redteam.test.ts` — **48 passed**
  (12 core + 36 red-team). Release-hook test confirms `__eiLibrary` is in the debug bundle and
  absent from the `EI_RELEASE=1` bundle; documented in `docs/ei/RELEASE_GATES.md`.
- `E4-011`: twin APK built from clean commit `cc1122ffe90b`
  (`artifacts/ei-twin-cc1122ffe90b.apk`, sha256
  `84d640d6e15aef89ff3b153b49c0a19fc3b0b854d05bd56e39595b961635d99e`, build-info head matches).
- `E4-012`: installed APK pulled from the Pixel 8a — sha256 identical to the artifact above.

## Device proof (Pixel 8a, wireless transport)

- `E4-013`: adb `SEND text/plain` to `ShareActivity` saved immediately, sheet showed `SAVED`,
  folder chip `Reading` (last-used folder), preview row, optional take, Done/Undo; untouched
  sheet auto-closed at ~3 s into a 3 s Undo snackbar, then `mCurrentFocus` returned to the
  launcher/source app. Screenshots `e4a-share-sheet.png`, `e4a-after-autoclose.png`.
- `E4-014`: `scripts/checks/e4a-library-device.js` on device — page title Library, chips
  All/General/Reading; seeded items: fetched title `Fetched Title A` shown rather than take
  `my take on A`; statuses `indexed`/`private`/`failed`; tier changed to `Established`; search
  filter 1 hit then cleared 3; delete 3→2, Undo 2→3; move to Reading + folder filter 1;
  long-press selection bar `1 selected`; composer save; metadata-only item saved
  `metadata-only`; snapshot export `5 item(s)`, clean import `5 item(s)`, tampered snapshot
  import `5 item(s); 1 line(s) quarantined` with counts preserved (fail-open); no key-shaped
  text on screen. Share-persisted items included the real adb shares, with `utm_*` stripped and
  `api_key`/`token` redacted (`[REDACTED]`) and marked `private`.
- Native SSRF guard probes on device (via debug seam): `127.0.0.1`, `169.254.169.254`,
  `192.168.1.1` refused as `blocked address`, `file:` refused as `scheme not allowed`.
- Snapshots live under the workspace root on internal storage
  (`/sdcard/Documents/ei-home/library/`); USB was not attached.

## Honest gaps / UNVERIFIED

- A live public-page fetch through the native pipeline was **not** proven on device: the real
  share of `https://example.com/article-two` reached the native fetch path but the OS rejected
  the TLS chain (`Trust anchor ... not found`), and WorkManager retried 3 times before marking it
  `failed` with that error (recorded in the device output). The indexed path was proven through
  the same pipeline with a fake transport; the native guard was proven on device.
- Real browser UI share was not automated; adb `SEND text/plain` intents exercised the same
  `ShareActivity` path. One owner-run browser share is listed in the batched asks.
- USB drive round trip remains UNVERIFIED (no volume attached).
- The twin APK was built at `cc1122ff`; the later gate commit adds only the E4a report, evidence,
  decisions and the future-set seed (`src/brain/future.ts`, debug/eval data), not runtime code.

## Corrections made during the gate (declared)

1. Settings notice was only rendered on the list panel, hiding export/import/tamper results;
   moved above both panels.
2. Snapshot file selection sorted filenames lexicographically, so a tampered
   `snapshot-9999999999999` shadowed a clean export; switched to numeric timestamp order.
3. Card favicon `<img>` would have made the WebView fetch a page-supplied URL directly outside
   the native SSRF-guarded path; replaced by a letter tile (also removed broken-image tiles).
4. The E4a device check script's status selector dropped the status field; corrected. Its clean
   import now succeeds without quarantine after old test snapshots are cleared.
