# Screen: Files — preview card (panel)

- **Name / route / entry / exit:** Panel at bottom of Files tab
  (`data-testid=file-preview`). Entry: tap a file row. Exit: tap another
  file, or navigate away (panel is kept in page state while on Files).
- **Purpose / job:** "Read this file's text without leaving the list."
- **When/how used:** Quick check of a small text file, one-handed; often
  while scanning a long list (panel below fold is a problem — Known).
- **Status:** REAL. Proof: files.ts preview render (~281) + `readText`;
  device walk: tapped first file, preview showed its text.
- **Layout today:** Card headed "PREVIEW" + file name, body = file text
  (plain, no wrapping controls). No close button in code (walk found none).
- **Content/data:** Text content read via native `readText`; large/binary
  handling: UNKNOWN cap from UI code (native may error → preview shows
  error state). Sample: a 16-byte verification note.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | (tap other row) | file name | Replace preview with that file | `openFile` | none | preview swaps | unreadable → error in card |

  No other controls. There is deliberately no edit button (Files never
  edits in place; Spark writes are the edit path).
- **States:** Empty: absent. Loading: card appears once read resolves.
  Error: message in card (cause text from native). Offline: fine (local).
  Success: text shown.
- **Rules/edge:** Read-only. Path already guard-checked on list load.
- **Known problems:** Panel renders below the list (off-screen for top
  rows); no close/scroll-into-view; no truncation notice visible in walk.
- **Planned changes:** None sourced.
