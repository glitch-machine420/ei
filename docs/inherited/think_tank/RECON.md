# RECON — Think Tank (P0′)

Read-only reconnaissance executed before any code (R1–R11). No existing file was
created, edited, deleted, or renamed during recon. This file records findings,
the `[RT-*]` placeholder resolutions, and the one owner authorization needed to
begin P0.

## 0. Working-tree state and owner authorization

- Branch `main` @ `04ca59d`; **993 commits behind `origin/main`** (0 ahead).
- **Uncommitted changes present at recon time:** 10 modified tracked files
  (`app/public/index.html`, `matey-design.{css,js}`, `matey-porthole.{css,js}`,
  `matey-round2.css`, `preview.html`, `scripts/capture-parity.py`,
  `scripts/verify-home-parity.mjs`, `scripts/verify-transplant.mjs`) plus ~190
  untracked paths and 6 pre-existing stashes.
- The build plan's STOP CONDITION ("uncommitted changes exist → HALT") was
  triggered. **Owner decision (2026-11-25): "Authorize proceeding on dirty tree."**
  Owner instruction overrides the spec stop-condition. Constraint honored
  throughout P0: **zero edits to existing files**; the 10 modified files remain
  byte-identical (verified `git status --short` still shows exactly 10 ` M`).

## 1. `[RT-*]` placeholder resolutions (from R1–R11)

| Placeholder | Resolution |
|---|---|
| `[RT-MODULE-DIR]` | New top-level sibling dir `app/public/think-tank/` (sibling to `app/`, `backend/`, `src/`), never inside existing source trees. Tests in `app/scripts/testing/think-tank/`; docs in `docs/think_tank/`. |
| `[RT-HOOK-SITE]` | `app/public/matey-agent-runtime.js:788-790` (beforeRun/afterRun/onEvent); `app/src-intel/exec-bridge.js:395` `installToolHook` (dispatcher.dispatch wrap); `app/public/sd-agent-tools.js:537` `SDWriteGate` + `app/src-intel/voice.js` (owner signals); backend `backend/agent/nodes.py:44` `EventSink`. Used at ATTACH only. |
| `[RT-TELEMETRY]` | `window.SDTelemetry` (`app/public/matey-agent-telemetry.js`): 200K/run, 2M/day, warn 80% (`WARN_RATIO 0.8`). Read-only; never duplicated. |
| `[RT-INDEX]` | FNV-1a: `app/public/matey-retrieval.js:22` `hashString` (keyword index), `app/src-intel/graph.js:26` `contentHash`, `app/src-intel/brain.js:58` `fnv1a`. Reused, not reimplemented. |
| `[RT-STORE]` | No SQLite in repo → `ThinkTankStore` interface over **IndexedDB**; additive versioned migrations per `app/public/matey-migrations.js`. |
| `[RT-CLOCK]` | No FakeClock in code; `performance.now()`/`Date.now()`. P0 adds an injectable `Clock` + `FakeClock` (monotonic). |
| `[RT-SECRETS]` | `window.SDRedact` (`matey-agent-telemetry.js:91/433`), `matey-context.js:21` `SECRET_PATTERNS`/`scanSecret`, backend `PrivacyGuard`. G24 mirrors these. |

## 2. Hook-compatibility check (stop-condition #2)

Existing hook mechanisms are **present but compatible** with the five-method
`AgentHooks` interface — no `RECON_CONFLICTS.md` required:

- `beforeRun` ↔ `beforePlan`; `installToolHook` dispatch-wrap ↔ `beforeTool`/`afterTool`;
  `afterRun`/`run.completed` ↔ `afterTask`; `SDWriteGate`/voice/`ApprovalQueue` ↔ `onOwnerSignal`.

Decision to confirm at Attach: expose `AgentHooks` as a facade over these seams.

## 3. Spec vs. reality (recorded per §0.1.5)

- "200K caps and 70% thresholds" → code is **200K/run, 2M/day, warn 80%**; 70% is
  context-compaction (R-CX-1), a different mechanism.
- "SQLite?" → **IndexedDB only**; adapter wraps IndexedDB.
- "FNV-indexed keyword retrieval" → split across 5 impls; keyword index =
  `matey-retrieval.js hashString`; entry points `SDRetrieval.searchWorkspace`,
  `brain.hydrate`, `continuum.recallContext`.
- "History panel ↔ brain" → History keyed by session `id`; task link via `runId`/`taskId`.
- Target package `com.spacediver.agent.test` → **confirmed** (twin build type).
- Spend-category enum (reflex/lens/case) → **absent**; must be added.
- `FakeClock`/injectable monotonic clock → **absent**; built in P0.

## 4. What P0 builds (isolated, flag OFF, invisible)

All new files under `app/public/think-tank/` + `docs/think_tank/`. See `REPORT_P0.md`.