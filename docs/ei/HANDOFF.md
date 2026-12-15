# ei — Handoff

Updated: 2026-12-15. Read this first when resuming; then `PROGRESS.md`, `DECISIONS.md`,
`BLUEPRINT.md`, `STANDING_RULES.md`.

## State

- Gates passed with evidence: `gate-e0`, `gate-e1`, `gate-e2`, `gate-e2b`, `gate-e1b`,
  `gate-e3a`, `gate-e3b`, `gate-e4a`, `gate-e4b`.
- PROGRESS total: **61%** (D0 in progress).
- Branch: `phase/d0-foundation`.
- Tests: **367 passed, 0 skipped, 25 files**; typecheck clean. Last APK
  `artifacts/ei-twin-ba32d5aa2245.apk` (pre-diagnostics) sha `268ce67...`; the
  diagnostic build was not committed.
- Apk stamp head at last clean build: `ba32d5aa2245`.

## Done in D0 (so far)

Task 1 (HTTPS real-device diagnosis) — DONE:
- D-034 recorded verbatim (example.com not proof target; no trust substitution).
- EiTls diagnostic removed; release-gate scan for `android.util.Log` added (8 gates).
- Honest `tls-chain-untrusted` classification in pipeline/runtime/UI; Retry +
  save-as-metadata-only controls in Library item detail.
- 20-host probe: 17 indexed, 3 trust-anchor (github.com, bbc.com, cnn.com) +
  example.com/iana.org (AAA) — all server-side chain-to-removed-root.
- 3 real public pages (Wikipedia, Google, Apple) indexed on device.
- example.com classifies as `failed tls-chain-untrusted`.
- AIA trade-offs documented in LIBRARY_SPEC.md.
- PROGRESS/E4b report UNVERIFIED lines updated.

Task 4 (tokens) — DONE (uncommitted refactor was present; now committed):
- `src/styles/tokens.css` + component CSS migrated to token-only values; all
  used tokens defined; build passes.

## Done in D0 (B-series)

- B1: origin added (https://github.com/glitch-machine420/ei). PUSH BLOCKED: repo does not exist (404); gh authenticated as zerocopies. Owner must create/provide repo. No history rewrite (D-036). History contains phone IP 192.168.1.168 in docs/inherited/think_tank/REPORT_ATTACH_3.md (accepted).
- B2: real provider fixtures captured (openai 401, anthropic 401, gemini 400, openrouter 200/470 models). parseModels passes all; no parser fix needed. OpenRouter device "malformed" was transport/bridge, not parser.
- B3: trust-store discrimination. Android 17 / patch 2026-12-05 / sdk 37. Device store has needed roots (USERTrust ECC/RSA, GlobalSign R3/R5/E46/R46, SSL.com 2022, Sectigo R46/E46). openssl verifies all 5 chains OK against device store. Conclusion: platform path-building limit (Conscrypt), not stale store. AAA root absent but alternative valid path exists.
- B4: token refactor originated as uncommitted work swept into commit 1e23c1b ("Keep token refactor"). Reverted in 9b743e3.
- B5: docs/ei/ui/baseline/ created with SCREENSHOTS.md + CONTROLS.md.

## Not done in D0

- B6: UI contract + facade (Task 3): screen-by-screen migration, one commit each, zero pixel-diff.
- B7: tokens redo (Task 4) after B6.
- Gate D0, tag gate-d0, bundle, report, PASTE_TO_CLAUDE.md.
- Push (blocked on repo).

## Next task

Resume D0: write UI inventory (`docs/ei/UI_INVENTORY.md`) and UI contract/facade
(`docs/ei/UI_CONTRACT.md`), then gate D0 (clean build, install, sha compare,
tag `gate-d0`, bundle, report, PASTE_TO_CLAUDE.md). Verify no visual change.

## Open owner asks

1. Confirm the token refactor is acceptable (no visual change intended).
2. Real browser share and USB drive still optional.
3. context.v2 / memory injection stay OFF.

## Device state

- Pixel 8a, wireless adb `adb-43161JEKB05998-gdQbKt._adb-tls-connect._tcp`.
- Installed twin from `ba32d5aa2245` build (sha `268ce67...`).
- Library on phone holds proof items (lib-0001..lib-0004).

STOPPED: CONTEXT
