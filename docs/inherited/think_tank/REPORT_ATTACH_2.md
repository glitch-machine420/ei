# ATTACH-2 Report: First authorized edits to existing files (flag OFF)

Date: 2026-11-25 | Base: `main` @ `04ca59d` (dirty; owner-authorized) | Package: com.spacediver.agent.test (target, untouched)

## 1. Summary
Made the minimal, flag-gated edits to existing files for ATT-2.1 (flags) and
ATT-2.2 (hook wiring). ATT-2.3 and ATT-2.4 are STOPPED and logged in
`RECON_CONFLICTS.md` (C3, C4) — see §5. `think_tank.enabled` stays **OFF**;
every new call site is a no-op when OFF.

## 2. Baseline-relative diff (only the authorized files)
| File | Edit (minimal) |
|---|---|
| `app/public/matey-flags.js` | Added 5 CAPABILITIES entries: `think_tank.enabled` (default false) + `think_tank.reflex`, `think_tank.lenses`, `think_tank.doctrine_injection`, `think_tank.scout` (all default false). |
| `app/src-intel/exec-bridge.js` | Imported `createNoopHooks` from `../public/think-tank/src/hooks.js` (dependency-free; NOT the full index, which pulls `node:fs`). Added lazy `thinkTankHooks()` (instantiated only when `think_tank.enabled === true`), `beforeTool`/`afterTool` calls in the dispatcher wrap, an `onOwnerSignal` bus subscription, and a `window.SDThinkTank` facade for the classic runtime. |
| `app/public/matey-agent-runtime.js` | Two guarded calls: `window.SDThinkTank.beforePlan` in `beforeRun`, `window.SDThinkTank.afterTask` in `afterRun`. No-op when the facade is absent (flag OFF). |

No other tracked file edited. No restyle/refactor.

## 3. Commands run (exact) and results
```
$ node --check app/src-intel/exec-bridge.js   # OK
$ node --check app/public/matey-flags.js       # OK
$ node --check app/public/matey-agent-runtime.js # OK

$ (cd app/public/think-tank && node --test ../../scripts/testing/think-tank/)
# tests 178
# pass 178
# fail 0

$ (cd app/public/think-tank && npm run tt:gate --silent)
[tt:gate] matrix missing: (none)
[tt:gate] PASS

$ git status --short | grep -cE "^ M"
13      # 10 baseline + 3 authorized ATT-2 files
```

## 4. Flag discipline
- `think_tank.enabled` default **false** (registered in `matey-flags.js`).
- `thinkTankHooks()` returns `null` unless `SDFlags.enabled('think_tank.enabled') === true`; the hook object is not instantiated when OFF.
- All new runtime call sites are wrapped in try/catch and check `window.SDThinkTank` — absent when OFF.

## 5. STOP items (logged in RECON_CONFLICTS.md)
- **C3 — ATT-2.3 telemetry spend category:** no `consumption`/`category` concept exists in `matey-agent-telemetry.js` source (only built `web.*.js` bundles). Adding one would be a new feature, not a mapping. STOP; owner decision requested.
- **C4 — ATT-2.4 UI attach:** requires the flag enabled + on-device to verify; editing the large pre-existing UI files offline risks regressions. STOP; no UI edits made.

## 6. Footprint
13 tracked-modified files = the 10 owner-baseline files (unchanged) + the 3
authorized ATT-2 files above. Module remains untracked at
`app/public/think-tank/` and `app/scripts/testing/think-tank/`.

## 7. Next
Blocked on owner decisions C3/C4. ATT-3 (equivalence + on-device) not started;
on-device steps require the twin build and are not runnable in this offline
environment.