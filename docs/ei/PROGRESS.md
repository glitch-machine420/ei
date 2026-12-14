# ei — Progress

Weighted completion of the release candidate. Weights reflect build risk and the product
thesis, not line count. A phase is only counted when its gate passed **with evidence**;
`UNVERIFIED` items inside a passed phase still reduce the phase's own credit and are listed.

| Phase | Scope | Weight | Status | Credit |
|---|---|---|---|---|
| E0 | Foundation: specs, blueprint, decisions, evidence tooling, identity, Android shell | 10% | GATE PASSED | 10% |
| E1 | Agent core: providers, run loop, modes, plan, write gate, DoD, traces | 18% | GATE PASSED | 18% |
| E2 | Workspace: root selection, scoped files, file manager, ei-home | 12% | GATE PASSED (partial file ops) | 10% |
| E3 | Brain v1: memory, DNA, world graph, evidence gate, context assembler shadow | 14% | NOT STARTED | 0% |
| E4 | Library (VOTS): share intake, parsing, BM25, citations | 10% | NOT STARTED | 0% |
| E5 | Build & preview: esbuild-wasm, sandbox, repair loop | 10% | NOT STARTED | 0% |
| E6 | Evolution engine: Think Tank, shadow tests, fitness, ledger, rollback | 14% | NOT STARTED | 0% |
| E7 | Canopy + shared brain across workspaces | 6% | NOT STARTED | 0% |
| E8 | Surfaces: Time Travel, Neural Constellation, themes, UI audit | 4% | NOT STARTED | 0% |
| E9 | Hardening + release candidate | 2% | NOT STARTED | 0% |
| **Total** | | **100%** | | **38%** |

## Gate log

| Gate | Date | Result | Evidence |
|---|---|---|---|
| gate-e0 | 2026-12-14 | PASS (1 process deviation, 4 UNVERIFIED) | E0-001…E0-014, `docs/ei/reports/E0_REPORT.md` |
| gate-e1 | 2026-12-14 | PASS (2 scope deviations, 4 UNVERIFIED) | E1-001…E1-016, `docs/ei/reports/E1_REPORT.md` |
| gate-e2 | 2026-12-14 | PASS internal; USB + move/copy UI UNVERIFIED | E2-001…E2-015, `docs/ei/reports/E2_REPORT.md` |

## Phase detail

### E0 — Foundation (in progress)
- [x] Reference repo read; inherited specs copied to `docs/inherited/`
- [x] BLUEPRINT / DECISIONS / PROGRESS
- [x] Evidence runner + ledger
- [x] Identity: hand-built wordmark, icon, splash, pitch-black tokens
- [x] Vite + TS + Capacitor shell with dock and honest placeholders
- [x] Clean-tree APK install + launch on Pixel 8a, stamp == HEAD
- [x] E0 report + PASTE_TO_CLAUDE

## UNVERIFIED / carry-forward
- USB drive behaviour (E2) — no drive attached at E0; will be listed for the owner if still
  absent at the E2 gate.
- Real provider requests — no key supplied; all provider work is mock-only by default.
