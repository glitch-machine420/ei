# RECON_CONFLICTS — Think Tank

Log of conflicts/decisions that the spec (§13) requires be recorded, not silently
resolved. Read-only recon + P0; no pre-existing file was edited.

## C1 — Module-location deviation — RESOLVED (ATT-1, 2026-11-25)

- **Owner decision:** MOVE the module (no app behavior change).
- **Executed (working tree):**
  - `think_tank/` → `app/public/think-tank/`
  - `think_tank/test/` → `app/scripts/testing/think-tank/`
- **Updated:** module-internal import paths, `app/public/think-tank/package.json`
  script paths (`test`, `tt:eval`, `tt:gate`), and docs references.
- **Verification:** full suite **178/178** from the new paths; `tt:eval` and
  `tt:gate` pass (matrix missing: none).
- **Footprint:** `git status` shows the module only as untracked at the new
  locations (`?? app/public/think-tank/`, `?? app/scripts/testing/think-tank/`);
  **zero tracked-file changes** (baseline 10 modified files unchanged).
- **Commit:** base `04ca59d`; the move is in the working tree. No commit was
  created (the owner has not requested one); the commit hash will be recorded
  when the owner authorizes a commit.

## C2 — Hook interface (no conflict)

Existing hooks (`matey-agent-runtime.js:788-790`, `exec-bridge.js:395`,
`sd-agent-tools.js:537`, `voice.js`, backend `nodes.py:44`) are COMPATIBLE with
the five-method `AgentHooks` interface. No `RECON_CONFLICTS` entry required; the
facade decision is recorded in `RECON.md` §2 and `RECONCILE_INVENTORY.md`.

## C3 — SDTelemetry "consumption category" has no source site (ATT-2.3) — RESOLVED (owner, 2026-11-25)

- **Finding:** `app/public/matey-agent-telemetry.js` has no `consumption` or
  `category` concept in source (grep: 0 hits). The only `consumption` strings in
  the repo are inside built bundles (`app/public/web.*.js`), which are generated
  artifacts and must not be hand-edited.
- **Owner resolution:** DROP the ATT-2.3 telemetry-file edit from scope
  permanently. No telemetry source edit will be made.
- **Attribution design:** spend attribution lives in the module's own
  `BudgetLedger`, consuming `window.SDTelemetry` **public exports READ-ONLY**
  (no second counter, no telemetry mutation).
- **Future attach item:** when the app later introduces native spend categories,
  a one-line mapping becomes a future attach item (not part of ATT-2/ATT-3).
- **Status:** RESOLVED. ATT-2.3 is dropped; `matey-agent-telemetry.js` is
  untouched.

## C4 — UI attach (ATT-2.4) — RESEQUENCED to ATT-4 (owner, 2026-11-25)

- **Finding:** the activity row / Brain entry / Stats / Case view must be
  observable to verify, which requires `think_tank.enabled` (a separate owner
  decision) and an on-device build. Editing the large pre-existing UI files
  (`matey-brain.js`, `matey-porthole.js`, `matey-design.js`) without the ability
  to run/verify them offline risks regressions and violates the "do not restyle
  or improve" boundary.
- **Owner resolution:** UI attach is **resequenced as ATT-4** (not cancelled). It
  is executed **only AFTER enablement is verified on-device** (i.e. after ATT-3
  §9.9 passes with the flag ON on the twin build).
- **Status:** RESEQUENCED. No UI edits made in ATT-2/ATT-3; ATT-4 is the
  authorized home for the activity row, Brain sheet, Stats tab, and Case view
  once enablement is proven on-device.