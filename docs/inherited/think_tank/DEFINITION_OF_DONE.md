# Definition of Done — School of Thoughts & Think Tank (spec §13.5)

Status at P5 (flag OFF, offline). The ATTACH PHASE items are explicitly deferred
and require separate owner authorization.

| # | Done criterion | Status | Evidence |
|---|---|---|---|
| 1 | All gates P0–P5 passed with reports | P0–P4 accepted; P5 report published (pending owner sign-off) | `REPORT_P0.md` … `REPORT_P5.md` |
| 2 | Every invariant has a passing test (auto-generated matrix) | PASS — 12/12 | `test/invariant-matrix.test.mjs`; `npm run tt:gate` (matrix missing: none) |
| 3 | Owner acceptance checklist (§9.9) passes on device | DEFERRED — Attach-phase (offline, no device, flag OFF) | §9.8/§9.9 require on-device smoke |
| 4 | Kill switch restores prior behavior | PASS — default OFF, `isEnabled` false | `test/hooks.test.mjs`, `test/flags.test.mjs`; `THINK_TANK_FLAGS` |
| 5 | User-facing "How the agent learns" page exists | PASS | `docs/think_tank/HOW_THE_AGENT_LEARNS.md` |
| 6 | No skipped or quarantined tests without an owner-visible note | PASS — 0 skipped | `node --test app/scripts/testing/think-tank/` |
| 7 | Eval + regression gate runnable in CI, < 5 min | PASS — 1.45 s / 1.13 s | `npm run tt:eval`, `npm run tt:gate` |
| 8 | Export/import + forget cascade + retention | PASS | `test/portability.test.mjs`, `test/retention.test.mjs` |
| 9 | Full replay determinism across all phases | PASS | `test/full-replay.test.mjs` (G25) |

## Deferred to ATTACH (separate owner authorization)

- Module location decision (RECON_CONFLICTS C1) and hook wiring.
- IndexedDB `ThinkTankStore` adapter + store-contract run on device.
- Gray-card UI (activity row, approval card, Brain sheet, Stats, Case view).
- On-device smoke (§9.8) and owner acceptance checklist (§9.9).
- Persist/rebuild the P3/P4 in-memory caches (see `RECONCILE_INVENTORY.md`).