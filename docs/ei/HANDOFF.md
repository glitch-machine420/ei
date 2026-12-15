# ei — Handoff

Updated: 2026-12-15. Read this first when resuming; then `PROGRESS.md`, `DECISIONS.md`,
`BLUEPRINT.md`, `STANDING_RULES.md`.

## State

- Gates passed with evidence: `gate-e0`, `gate-e1`, `gate-e2`, `gate-e2b`, `gate-e1b`,
  `gate-e3a`, `gate-e3b`, `gate-e4a`, `gate-e4b`.
- PROGRESS total: **61%** (D0 in progress).
- Branch: `phase/d0-foundation`, HEAD `62f45e4`, clean tree. `gate-d0` points at
  `62f45e4` and is PROVISIONAL (D-039). Parked branch `parked/d0-device-evidence`
  (70f9ba3) holds the eef6c75 device evidence; stash list is empty.
- Tests: **373 passed, 0 skipped, 27 files**; typecheck clean (D0-008). Installed APK
  sha `a73f91e8...` == `artifacts/ei-twin-eef6c75c3231.apk` (build-info gitHead eef6c75;
  HEAD advanced to 62f45e4 by docs-only commit).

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

## Progress this run (2026-12-15 resume)

- P1 DONE: device-evidence stash 0d526e0 -> branch `parked/d0-device-evidence`
  (70f9ba3, tree identical); stash list empty; ledger D0-007/D0-008; D-039 recorded.
- P2 DONE: `glitch-machine420/ei` pushed (all branches + 12 tags, ls-remote verified,
  D0-009). Repo pre-existing `main` untouched.
- P3 DONE: C2 device proof complete (D0-010/011/012). Root cause: the old 512KB
  native cap truncated the ~936KB OpenRouter models JSON, so JS parse failed as
  malformed. Library cap: near-2MB indexed, over-cap honest failure (real + simulated).
- P4 DONE: Gemini marker test + D-037/D-035 citations (D0-013).
- P5 DONE: gate-d0-final tagged at cbc370c + pushed; clean build installed and
  sha-compared (72498057); bundle made (D0-014). D0 credit stays 0% until P6/P7.
- R1 DONE: OpenRouter validation via /auth/key (D-040 rulings recorded);
  bogus->bad-key on device (D0-016); 380 tests green. Valid-key happy path
  unit-proven only (needs a real key to prove on device; not supplied).
- R2 DONE: masked pixel-diff tool + masks + self-test PASS; pre-design captures
  in docs/ei/ui/pre-design/; re-diffs explained (D0-017/018).
- Design Program started (D-041): R5/R6 CANCELLED, weight moved to DP (4%).
  U0 DONE (gate-u0): REQUIREMENTS/TRUTH_AUDIT/RESEARCH/FEATURE_MATRIX/PATTERNS/
  PROVIDERS_RESEARCH/FEATURES in docs/ei/design/; REMOTE_AND_STAMP.md (R4).
- V-track DONE except V6 impl (deferred V6b): remote main promoted (V-002);
  mock twin-only + release gate (V2); RealProvider SSE transport proven vs
  fake server on device (V-003); catalogue snapshot+loader (V-004); specs +
  local/LAN design in docs/ei/design/specs/ (V-005). 399 tests green.
- Verification (D0-008): installed == eef6c75 artifact; 373 tests pass; tsc clean.
  Mismatches vs older docs: test count 373 not 367; latest build eef6c75 not ba32d5a.

## Next task

U1 (owner mockups from PASTE_TO_CLAUDE digest; no UI code until approved),
then V6b local/LAN implementation if approved. Open owner steps in
docs/ei/PASTE_TO_CLAUDE.md (real-key proof is owner-run by tapping Send test
message after typing the key in-app).

## Open owner asks

1. Confirm the token refactor is acceptable (no visual change intended).
2. Real browser share and USB drive still optional.
3. context.v2 / memory injection stay OFF.

## Device state

- Pixel 8a, wireless adb `adb-43161JEKB05998-gdQbKt._adb-tls-connect._tcp`.
- Installed twin from `ba32d5aa2245` build (sha `268ce67...`).
- Library on phone holds proof items (lib-0001..lib-0004).

STOPPED: CONTEXT
