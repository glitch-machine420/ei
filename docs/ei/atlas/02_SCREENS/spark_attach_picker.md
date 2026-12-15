# Screen: Spark — Attach-from-Library picker (panel)

- **Name / route / entry / exit:** Panel inside Spark composer
  (`data-testid=attach-picker`). Entry: **Attach from Library** chip on
  Spark (`spark.ts:303,346-351`). Exit: **close** chip, or unchecking all.
- **Purpose / job:** "Pick saved pages to include in this question."
- **When/how used:** Occasional (when asking *about* saved material);
  modal-ish but non-blocking — composer stays editable.
- **Status:** REAL. Proof: `spark.ts:258-284`; device walk `CAP` walk
  "spark-attach" (picker listing 5 seeded items with close). Screenshot:
  the panel is visible in pre-reload captures; current-clean capture in
  `CAP-spark-done` does not show it open.
- **Layout today:** Card under composer tools titled "attach from library"
  with **close** chip at right; one checkbox row per Library item
  (title-or-domain + domain muted). Empty library: note "The library is
  empty. Share a link or save one from the Library tab first."
- **Content/data:** All Library items (no limit enforced in code — long
  lists scroll page). Sample rows: `Example Domain — example.com`.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Checkbox row | item title/domain | Attach/detach item for next runs' scope | `setAttachedFromLibrary` `spark.ts:358-366` | toggle; × chip on composer removes | chip appears above composer; re-render | item deleted meanwhile → chip may dangle UNKNOWN |
  | Close | "close" | Hide panel (attachments kept) | `spark.ts:352-357` | none | panel collapses | — |

- **States:** First-run=empty note. Loading: library loaded sync. Error:
  none. Offline: items local, fine. Busy: checkboxes still toggle mid-run
  (affects next run only — not stated on screen). Success: scope chip.
- **Rules/edge:** Attachment set persists across visits in the session
  (`getAttachedFromLibrary`, `spark.ts:466`); folder `@` mentions are
  separate and combine (`buildScopedTask`).
- **Known problems:** Panel state survives tab switches (sticky open caught
  in captures) — reopening Spark later finds it open unexpectedly. No
  search inside picker. No "indexed only" filter (pending/failed items
  attach silently).
- **Planned changes:** None sourced directly; Library-composer unification
  is CANDIDATE (06_FEATURES).
