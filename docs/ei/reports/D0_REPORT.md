# D0 report

Branch: phase/d0-foundation. HEAD: eef6c75. Tag: gate-d0 (local). Tests: 373 passed, typecheck clean.

## B1 Push
Origin added (https://github.com/glitch-machine420/ei). Push pending: gh authenticated only as zerocopies; repo 404 for zerocopies. Owner must log in as glitch-machine420 in browser, then push branches+tags. No history rewrite (D-036). History contains phone IP 192.168.1.168 in docs/inherited/think_tank/REPORT_ATTACH_3.md (accepted).

## B2 Real fixtures
Saved under tests/fixtures/real-providers/. OpenAI 401, Anthropic 401, Gemini 400, OpenRouter 200 (936065 bytes, 470 models). parseModels passes all. OpenRouter device "malformed" was MAX_BODY_BYTES 512KB truncation (C2); fixed to 2MB.

## B3 Trust store
Android 17 / sdk 37 / patch 2026-12-05. Needed roots present. openssl verifies all 5 chains. Conclusion: platform path-building limit (Conscrypt), not stale store (D-037).

## B4 Token refactor origin
Uncommitted work swept into commit 1e23c1b. Reverted in 9b743e3.

## B5 Baseline
docs/ei/ui/baseline/SCREENSHOTS.md + CONTROLS.md.

## C2 OpenRouter transport
MAX_BODY_BYTES raised 512KB->2MB; truncated flag added; validate.ts handles truncation. Device verified: OpenRouter body 936065 bytes, hash matches curl, not truncated.

## C3 Gemini
400 -> bad-key only when body carries invalid-key marker; bare 400 -> refused. Test passes.

## C4 Decisions
D-037, D-038 recorded; D-035 corrected; standing rules updated.

## C5 UI contract
docs/ei/UI_INVENTORY.md, docs/ei/UI_CONTRACT.md. All 6 screens pending migration.

## C6 Tokens
Skipped (C5 partial).

## Pending
- Push (auth blocker).
- C2 device regression test with >=1.5MB fake server + Library large-page proof.
- C5 screen migrations (6 pending).
- C6 tokens redo.
