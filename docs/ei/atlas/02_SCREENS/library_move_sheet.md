# Screen: Library — move-to-folder sheet

- **Name / route / entry / exit:** Modal sheet (`library-move-sheet`).
  Entry: card **move**, or selbar **move**. Exit: folder button, **cancel**,
  backdrop/Escape/back.
- **Purpose / job:** "Put this item(s) in that folder."
- **Status:** REAL. Proof: `library.ts:214-222`.
- **Layout today:** Bottom sheet titled "move to folder"; one button per
  folder (name only); **cancel** ghost.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Folder button | folder name | Move item(s) there, close sheet | `data-lib-move-to` → `moveItem(s)` | none (move again to undo) | card leaves current filter | folder deleted → sheet stale UNKNOWN |
  | Cancel | "cancel" | Abort | sheet close | — | sheet closes | — |

- **States:** Single folder (General only) still lists General. Error: n/a.
- **Known problems:** No "current folder" marker; bulk-move uses same sheet
  (title doesn't say how many). Sheet-primitive behaviour (focus trap etc.)
  per 03_COMPONENTS.
- **Planned changes:** None sourced.
