# V-track digest (paste to reviewer)

Remote: stub main archived at archive/stub-main (renamed, not deleted);
main = gate line + default (V-002). Tests 399/399, typecheck clean.

Done:
- V1 remote promoted (above).
- V2 mock removal: MockProvider/demo only in twin (EI_DEBUG); release shows
  honest no-provider first-run state; release-mock bundle-scan gate added.
- V3 real wiring: RealProvider (openai-chat/-responses, Anthropic, Gemini
  SSE dialects; tools; cancel; bounded retries pre-content; usage
  accounting) over native httpRequest/httpStream in EiKeysPlugin; budget
  governor (native day counter + preflight refusal, task accounting;
  agent cannot raise caps); workspace preload/flush to native root so
  approved writes land in Files. Device-proven vs local fake server
  (chat/tool/anthropic/gemini/bigstream; V-003). Zero paid calls.
- V4 catalogue: dated models.dev snapshot (330 providers, MIT notice
  bundled), loader with verification tiers + capability sources kept
  separate (D-042), tests.
- V5 specs in docs/ei/design/specs/: PROVIDER_SYSTEM, FEATURE_REGISTRY,
  UI_PORTS (subscribe/notify contracts), CAPTURE_MODE, DESIGN_LINT.
- V6 design: narrowest cleartext mechanism = native raw-socket path gated
  per-provider to private-range IP literals (no app-wide cleartext);
  Android 17 ACCESS_LOCAL_NETWORK verified (needed only at targetSdk 37;
  ei is 35). Implementation deferred (V6b, needs your go-ahead).

UNVERIFIED (earns no weight): real-key completion on device (you type the
key in-app and tap Send test message yourself; I verify via screen only);
V6 implementation; valid-key happy paths per dialect with real vendors.

Open questions for owner: approve V6b scope? supply key for owner-run proof?
Everything else proceeds on mockups (U1) when you approve them.
