# ATTACH-1 Report: Module location move (flag OFF)

Date: 2026-11-25 | Base: `main` @ `04ca59d` (dirty; owner-authorized) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary
Moved the Think Tank module to the repo's shipped-module and test conventions.
No app behavior change (flag OFF, nothing imports the module). Full suite
178/178 from the new paths; `tt:eval`/`tt:gate` pass.

## 2. Baseline-relative diff (renames/moves only)
| From | To |
|---|---|
| `think_tank/` | `app/public/think-tank/` |
| `think_tank/test/` | `app/scripts/testing/think-tank/` |

Module-internal path updates (only these):
- `app/scripts/testing/think-tank/*.test.mjs` — `../src/` → `../../../public/think-tank/src/`; `../../docs/think_tank/` → `../../../../docs/think_tank/`; `new URL('../test/')` → `new URL('./')`.
- `app/public/think-tank/src/eval.js` — fixtures path → `../../../../docs/think_tank/fixtures/`.
- `app/public/think-tank/scripts/tt-eval.mjs` — reports path → `../../../../docs/think_tank/reports/`.
- `app/public/think-tank/scripts/tt-gate.mjs` — test dir → `../../../scripts/testing/think-tank/`.
- `app/public/think-tank/package.json` — `test` → `node --test ../../scripts/testing/think-tank/`.
- `docs/think_tank/*.md` — path references updated to the new locations.

No other file touched.

## 3. Commands run (exact) and results
```
$ (cd app/public/think-tank && node --test ../../scripts/testing/think-tank/)
# tests 178
# pass 178
# fail 0
# skipped 0

$ (cd app/public/think-tank && npm run tt:eval --silent)
[tt:eval] wrote .../reports/metrics_2026-11-25.md in 235 ms

$ (cd app/public/think-tank && npm run tt:gate --silent)
[tt:gate] eval+matrix+gate in 175 ms
[tt:gate] matrix missing: (none)
[tt:gate] PASS

$ git status --short | grep -cE "^ M"
10      # baseline tracked-modified set, unchanged
```

## 4. Footprint check
- `git status` shows the module only as untracked at the new locations:
  `?? app/public/think-tank/`, `?? app/scripts/testing/think-tank/`.
- **Zero tracked-file changes** (the 10 owner-modified files are unchanged).
- The module was untracked at baseline, so git records no rename entries; the
  move is a working-tree relocation.

## 5. C1
`RECON_CONFLICTS.md` C1 updated to **RESOLVED** (move executed; base `04ca59d`;
no commit created — awaiting owner commit authorization).

## 6. Next
ATT-2 — the only authorized edits to pre-existing files (flags, hook wiring,
telemetry category, UI attach), each minimal and gated behind
`think_tank.enabled` (default OFF).