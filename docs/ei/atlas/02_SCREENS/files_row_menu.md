# Screen: Files — row actions sheet

- **Name / route / entry / exit:** Modal sheet (`data-testid=row-menu-wrap`
  / `row-menu`). Entry: row **···** button. Exit: **cancel**, backdrop tap,
  Escape, or system back (sheet primitive `src/core/sheet.ts`).
- **Purpose / job:** "Copy, move, or trash *this* item — deliberately."
- **When/how used:** Occasional, deliberate; two hands for confirms.
- **Status:** REAL. Proof: `files.ts:177-183` render + sheet primitive;
  walk opened menu state testid (`files-rowmenu` snapshot was too early —
  code-proven; G4 interaction checks cover sheet behaviour).
- **Layout today:** Bottom sheet: title = item name, buttons **copy**,
  **move**, **move to trash**, **cancel** ghost. Copy/move continue to
  destination sheet; trash continues to confirm sheet.
- **Content/data:** Target path passed (`data-menu=<path>`, dir flag).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Copy | "copy" | Open destination sheet in copy mode | files.ts:180 | dest sheet + possible conflict | sheet swaps | consent/root errors → status |
  | Move | "move" | Same, move mode | files.ts:181 | dest sheet + conflict | sheet swaps | cross-folder move uses copy+delete native |
  | Move to trash | "move to trash" | Open confirm sheet | files.ts:182 | confirm sheet (files_dest_conflict_sheets.md) | sheet swaps | trash unavailable → error |
  | Cancel | "cancel" | Close, no change | sheet close | — | sheet closes, focus back to ··· | — |

- **States:** Populated only. Busy transfer: menu still opens? UNKNOWN
  (transfer card separate). Error/offline: n/a (local native calls).
- **Rules/edge:** Sheet traps focus, locks scroll, Escape/back cancel —
  never confirms (sheet.ts contract, G4-proven). Destructive confirm
  inside keeps sheet open under backdrop (see confirm sheet).
- **Known problems:** Menu button glyph "···" unexplained for first-timers;
  three similar verbs (copy/move/move to trash) without icons/examples.
- **Planned changes:** None sourced.
