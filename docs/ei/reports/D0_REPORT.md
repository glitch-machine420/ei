# D0 report (final for P1–P4; P6/P7 tracked separately)

Branch: phase/d0-foundation. Gate tag: gate-d0-final at cbc370c (clean build,
installed, sha-compared, D0-014). Supersedes the provisional gate-d0 (62f45e4).

## What changed gate status (owner order P1–P4)

- gate-d0 (62f45e4) was PROVISIONAL (D-039): C1 (push) and the C2 device
  evidence were missing. Both now have evidence; P6/P7 work that lands after
  this tag is tracked below and does not retroactively change the tag.

## P1 — stash to branch

Device-evidence stash 0d526e0e converted to branch parked/d0-device-evidence
(commit 70f9ba3, tree identical to the stash, 9b1f18b). Stash list empty; the
single stash was the disclosed device-evidence one. (D0-007)

## P2 — push

gh device flow as glitch-machine420 (owner authorized in a private window);
repo glitch-machine420/ei visible (private); credential helper set; all
branches + all 12 tags pushed, ls-remote verified; no force; artifacts/
never pushed (gitignored). Remote pre-existing main untouched. (D0-009)

## P3 — C2 device proof (OpenRouter transport bug)

Root cause (one sentence): the native provider bridge capped response bodies
at 512 KB (old MAX_BODY_BYTES in EiKeysPlugin), truncating the ~936 KB
OpenRouter models JSON so the JS layer reported malformed; the cap is now
2 MB with an explicit truncated flag.

- Real OpenRouter list on device: 936209 bytes, sha256 of the JS-received
  body identical to a same-moment curl (85b5e5c5...), truncated=false,
  470 models, state valid. (D0-010)
- Device regression: local fake server /big/ returned a 1649977-byte models
  list (>=1.5 MB) over adb reverse; device validation valid (16000 models),
  raw sha identical to host, truncated=false. (D0-011)
- Library large page: simulated 1900000-byte page indexed; simulated
  2200000-byte page failed 'body exceeds 2 MB'; real Solar System page
  (host 1897832 bytes) indexed through the native transport; real over-cap
  page (host 2256391 bytes) failed 'body exceeds 2 MB'. Gutenberg attempts
  failed tls-chain-untrusted (known platform chain limit, not the cap).
  (D0-012)
- Four providers through the app's own validation path against the real
  endpoints with a bogus probe key (keyless requests are refused by the
  bridge): OpenAI bad-key 401, Anthropic bad-key 401, Gemini bad-key 400
  (invalid-key marker present), OpenRouter valid 200 / 470 models. (D0-010)

## P4 — C3/C4 evidence ids

- Gemini invalid-key marker: tests/gemini-classification.test.ts (fixture
  400+marker -> bad-key; bare 400 -> refused), classifier in
  src/agent/providers/registry.ts; run green in D0-013 (16 tests with
  provider-validate + real-provider-fixtures). Device Gemini verdict in
  D0-010 agrees (bad-key on marker).
- D-037 at docs/ei/DECISIONS.md:437; D-035 corrected at :451 and :518
  (extra ROOT anchors cannot help; option not implemented). (D0-013)

## Verification at gate

373 tests pass, 27 files; typecheck clean. Initial read-only verification
reconciled against older docs (D0-008): installed previously eef6c75
(a73f91e8) matching its artifact; test count had drifted 367 -> 373.

## Gate build

cbc370c clean build -> artifacts/ei-twin-cbc370c3dbc2.apk sha256
724980573f38496e26086f3b9c13150c11813e629e8260e5d11fc0f442011bc7; installed
APK sha identical; DOM stamp cbc370c == HEAD. Canary absent from dist/ and
gate logcat. Bundle artifacts/ei-gate-d0-final.bundle sha256
8f55ce25a11f91c85167aaa8ed6db47d1eb4e3c4bc9f9d961f1fe87f5634f5e4. (D0-014)

## Pending after this tag (owner order)

- P6 Task 3 UI contract/facade: 6 screens pending (Home, Library, Files,
  Settings and Providers, Brain inspector, Spark), one commit each, device
  smoke + zero pixel-diff per screen.
- P7 Task 4 tokens redo: only if P6 completes for every screen.
