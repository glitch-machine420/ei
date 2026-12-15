# Screen: Files

- **Name / route / entry / exit:** Files tab, `#/files`. Entry: dock
  **files**. Exit: dock tabs; row tap previews in place (files_preview.md);
  row **···** opens row menu.
- **Purpose / job:** "Show me my folder, preview a file, and move things
  around without breaking anything."
- **When/how used:** Frequent check-ins; one-handed browsing; destructive
  actions deliberately two-step (menu → confirm).
- **Status:** REAL. Proof: `src/ui/files.ts`; device walk (root card,
  listing, preview, trash — all tapped); `CAP-files-home` (inside ei-home).
- **Layout today (top to bottom):** [status/error strip] → root card:
  broad-root warning *or* chips row (kind · folder name · read/write ·
  entries count) → breadcrumb path (root crumb + segments, tappable) →
  action row (**new folder**, **create ei-home**, **refresh**, **trash**) →
  inline name-entry card when creating (seen in walk as dest-style form) →
  trash view if open → transfer card if copying → file list (folders ▸
  first, then files with size) → preview card if a file is selected.
  No-root state replaces listing with a card + **choose folder**.
- **Content/data:** Root name (sample: `Documents`), entry counts
  (sample: `14 entries`), each row: name + `folder` or human size
  (`16 B`, `7.4 KB`). Lists are capped by native layer (UNKNOWN exact cap
  from JS side; native `entryCount` may be -1 unknown).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Choose folder | "choose folder" / "choose another folder" | Android folder picker; persists root | `pickRoot` native via files.ts:251 | none | chips update | picker cancel → quiet; permission revoked later → error strip + re-pick |
  | Use anyway | "use this folder anyway" | Acknowledge broad-root warning for this root | files.ts:101 (`root-broad-ack`) | one tap ack | warning becomes slim status strip | reappears for a new broad root |
  | Breadcrumb crumbs | path segments | Jump to that level | `data-nav` files.ts:83-87 | none | listing reloads | stale path → error strip |
  | Folder row | name + "folder" | Enter folder | `data-dir` files.ts:111,297 | none | breadcrumb grows | deleted meanwhile → error |
  | File row | name + size | Preview (preview card loads text) | `data-file` → `openFile` + `readText` | none | preview card at bottom | unreadable/binary → error text in preview (code) |
  | Row menu ··· | "···" (aria "actions") | Open row-menu sheet | files_row_menu.md | per action | modal sheet | tiny target (see Known) |
  | New folder | "new folder" | OS prompt dialog (`window.prompt('folder name')`, files.ts:459) → creates folder in current dir | `EiWorkspace.mkdir` (native) | prompt Cancel = abort | listing refreshes | name with `/` or `..` silently ignored (code checks); other invalid → guard message |
  | Create ei-home | "create ei-home" | Create ei-home + 5 system subfolders (brain/canopy/library/traces/trash) | `initHome` native | none (idempotent-ish UNKNOWN) | folder appears (`CAP-files-home` shows it) | if root unwritable → error strip |
  | Refresh | "refresh" | Reload listing | `list` native | none | list updates | root gone → error + choose path |
  | Trash toggle | "trash" | Show/hide trash view | files.ts:273 | none | trash card above list | files_trash.md |

- **States:** First-run: no root → choose-folder card. Empty folder:
  header + empty list (no explicit empty message — code-proven gap).
  Loading: `busy` disables action row; listing replaced while fetching
  (walk: brief blank page possible). Populated: as layout. Error:
  `files-error` strip with cause; recovery = refresh / re-pick. Offline:
  fully usable (local). Permission denied: picker/error paths above.
  Busy: transfer card (files_dest_conflict_sheets.md). Success: transfer
  summary strip.
- **Rules/edge:** Paths are workspace-relative; `..`, absolute, backslash,
  NUL, %-encoded traversal rejected client-side *and* natively
  (`src/workspace/native.ts:105-118`). ei's own data goes under `ei-home`
  even in a broad root. Deletes go to trash (recoverable), purge is final.
- **Known problems:** "···" is a ~small target beside the row (old audit);
  new-folder uses a raw browser `window.prompt` (no styling, no validation feedback — worst surface in Files; rename does not exist in the row menu at all);
  preview at page bottom can be off-screen after tapping a top row;
  refresh blank-flash noted in walk; entry point to `choose folder` after
  ack is only via warning card gone → chips.
- **Planned changes:** File-manager completeness (search, sort, multi-select)
  — CANDIDATE/none sourced; `REPORT_UI_UX.md` file-area items.
