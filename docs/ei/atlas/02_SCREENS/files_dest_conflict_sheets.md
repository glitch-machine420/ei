# Screen: Files — destination sheet, conflict sheet, confirm sheet, transfer card

- **Name / route / entry / exit:** Three sibling modal sheets + a progress
  card (`dest-sheet`, `conflict-sheet`, `confirm-sheet`, `transfer-active`).
  Entry: row menu copy/move (dest), name clash (conflict), trash/purge/
  overwrite-needing actions (confirm). Exit: action buttons or cancel/back.
- **Purpose / job:** "Into which folder — and are you sure, given it exists?"
- **Status:** REAL. Proof: `files.ts:191-238` (dest/conflict/confirm
  renders), `:123-147` (transfer card); G3 seeded captures in repo history
  (`scripts/checks/g3-seeded-*.js`) for dest sheet.
- **Layout today (top→bottom):** Dest: title "move/copy <name> to…"
  (mode word from sheet.mode), breadcrumb crumbs, folder rows (tap to
  descend), **move here / copy here** primary, **cancel**. Conflict:
  "already there" style copy (05_MESSAGES), **overwrite it** [],
  **cancel**. Confirm: plain sentence + danger **confirm** button (dynamic
  `data-action`) + **cancel**. Transfer card (in-page, not sheet): percent
  bar + state text + pause/resume/cancel while running.
- **Content/data:** Destination folder listing (dirs only in dest);
  progress percent integer; state words copying/paused/resumed/conflict/
  done/cancelled/failed (native `CopyState`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Dest crumb/folder | folder name | Descend destination | `data-dest-nav/dir` | none | list + crumbs update | stale → error |
  | Move/copy here | "move here"/"copy here" | Start transfer to this folder | native `copy(move)` + progress listener | conflict sheet if clash | transfer card % | cancel mid-copy → partial dest state shown cancelled |
  | Overwrite it | "overwrite it" | Replace existing destination | native copy overwrite=true | this tap *is* the confirm after conflict prompt | transfer proceeds | failure → failed state + message |
  | Cancel (conflict) | "cancel" | Abort transfer, keep both | sheet close | — | back to list | — |
  | Confirm | "confirm" (danger) | Execute pending destructive action (trash/purge/overwrite paths) | dynamic action files.ts:235 | this is the confirm | result/summary strip | backdrop does **not** dismiss a destructive confirm |
  | Cancel (confirm/dest) | "cancel" | Abort | sheet close | — | sheet closes | — |
  | Pause/Resume | (transfer card) | Pause/resume native copy | `cancelCopy`/pause state files.ts transfer handlers | none | state text + % freeze | pause unavailable → failed |
  | Cancel copy | "cancel" | Abort copy | `cancelCopy()` files.ts:142 | none | "cancelled" state | — |

- **States:** Empty dest (no subfolders): itself + here/cancel. Loading:
  dest list fetch. Error: transfer `failed` + summary/error strip with
  cause. Busy: transfer card with live %. Success: summary strip
  (`transfer-summary`). Offline: n/a local. Permission: native error text.
- **Rules/edge:** Destructive confirms: backdrop tap ignored, Escape/back
  *cancel only* (never confirm) — sheet.ts contract + G4 device proof.
  Overwrite is the only in-flow data-loss path besides purge.
- **Known problems:** Conflict card copy generated dynamically (tone varies
  by path — see 05_MESSAGES); progress percent can sit at 0 for small
  files (feels stuck); new-folder bypasses sheets entirely via `window.prompt` (files.ts:459) — inconsistent with the sheet system; there is no rename action anywhere in Files.
- **Planned changes:** None sourced; transfer UX in `REPORT_UI_UX.md`.
