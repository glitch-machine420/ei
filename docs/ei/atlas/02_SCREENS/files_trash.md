# Screen: Files — trash view (panel)

- **Name / route / entry / exit:** Panel above file list
  (`data-testid=trash-view`, `trash-list`). Entry: **trash** button on
  Files. Exit: **close trash**.
- **Purpose / job:** "Undo a deletion, or finish it for good."
- **When/how used:** Rare, deliberate.
- **Status:** REAL. Proof: `files.ts:149-175`; device walk: trash toggled,
  1 seeded item listed with restore/purge/close.
- **Layout today:** Card "TRASH" + count chip; per item row: name
  (truncated), meta "unknown origin · <size>", **restore**, **purge**
  buttons; **close trash** bottom. Empty trash: card with empty message
  (code render branch).
- **Content/data:** Trash entries from native trash store: id, name, kind
  file/directory, bytes, originalPath, trashedAt, indexed flag
  (`src/workspace/native.ts` TrashEntry). Shown meta in walk: sample
  `1797234330564-ei-tra… · unknown origin · 9 B` (proof file — invented
  stand-in in atlas prose; screenshot of root trash not published).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Restore | "restore" | Put item back at original path (or chosen `to`) | native `restore` | none needed (reversible to trash again) | row leaves trash; listing refreshes | origin folder gone → error text |
  | Purge | "purge" | Permanently delete | confirm-sheet path → native `purge(confirm:true)` | **confirm sheet required** | row disappears | irreducible — no undo |
  | Close trash | "close trash" | Hide panel | files.ts:170 | none | panel hides | — |

- **States:** Empty: honest empty card. Loading: busy disables Files
  actions. Error: strip. Success: summary. Offline: fine.
- **Rules/edge:** Purge passes `confirm:true` only after the sheet confirm
  (native guard). Trash lives inside chosen root.
- **Known problems:** "unknown origin" for items trashed before origin
  tracking (walk-proven) — restore destination then ambiguous; truncated
  names hard to identify.
- **Planned changes:** None sourced.
