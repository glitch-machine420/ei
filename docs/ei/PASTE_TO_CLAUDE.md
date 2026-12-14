# ei — digest for review (E0)

**Project:** ei ("evolving intelligence"), Android-first AI agent, new app inheriting
Space Diver's ideas only. Package `com.ei.agent`, twin `com.ei.agent.test`.

**Phase E0 (foundation) — gate PASS.**

Built: repo + inherited spec copies; BLUEPRINT (module map, frozen interfaces, schemas
for memory/case/seed/trace/ledger/fitness, security S1–S5, context R-CTX-1…13), DECISIONS
(D-001…D-015), weighted PROGRESS; evidence runner writing literal output + exit code +
sha256 to an append-only ledger; hand-built SVG `ei` wordmark used for splash, header and
adaptive launcher icon over true black; Vite+TS+Capacitor 7 shell with the five-item dock
and honest placeholders; build stamp injected from git.

Verified on the Pixel 8a (twin): clean-tree APK builds, installs, launches; pulled-back APK
sha256 equals the built APK; splash shows the wordmark; on-device DOM (via CDP) shows
`build 0.1.0 · <HEAD> · com.ei.agent.test`; launcher label `ei`; 4/4 tests; no fatal
logcat errors. Evidence ids E0-001…E0-013 in `evidence/LEDGER.md`.

Not verified: uiautomator cannot read WebView text (using CDP instead); landscape;
release variant (deferred to E9); USB drive (needs hardware at E2).

Process note: the gate APK is built at clean commit A; its evidence is committed in child B
which carries `gate-e0`, because writing evidence necessarily dirties the tree (D-015).

**Next:** E1 agent core — provider layer with deterministic mock, run loop, Ask/Debug/Build
modes, plan card, hunk-diff write gate with exact approve/reject, Definition-of-Done,
session persistence, record-only trace pipeline.
