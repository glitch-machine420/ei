# Screen: Library — add-link composer (panel)

- **Name / route / entry / exit:** Panel at bottom of Library
  (`library-composer-open`). Entry: collapsed pill **Paste a link or share
  to ei**. Exit: **save** (collapses) or **cancel**.
- **Purpose / job:** "Save a link by pasting it."
- **Status:** REAL. Proof: `library.ts:299-310`; walk opened composer.
- **Layout today:** Optional clipboard-suggestion chip ("Save <domain>?")
  if clipboard holds a URL → URL input (placeholder `https://…`, url
  keyboard) → **save** primary, **cancel**.
- **Content/data:** Pasted text; canonicalised/deduped server-side-style in
  `library/canonical.ts` (credentials redacted, fragment dropped).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Clipboard chip | "Save <domain>?" | Fill+save clipboard URL | `data-lib-clipboard-save` | none (undo snack after) | item appears, undo offered | not a link → refused message |
  | URL input | `https://…` | Link text | `saveLink` | — | typed value kept on error? UNKNOWN | bad URL → notice, item not created |
  | Save | "save" | Create item in last-used folder; start fetch | `saveLink`+`fetchItem` schedule | undo snack | card appears top, dot pending | duplicate → merges into existing |
  | Cancel | "cancel" | Collapse, discard draft? (draft kept in state.composerUrl — code) | `data-lib-composer-close` | — | pill returns | draft may reappear next open (Known) |

- **States:** First-run: empty library copy elsewhere. Loading: fetch dot.
  Error: notice strip with reason. Offline: saved pending, retry scheduled.
  Success: undo snack "Undo".
- **Rules/edge:** Last-used folder is the default destination (named in
  empty-state copy). Private-looking URLs stored as private, never fetched.
- **Known problems:** Draft URL persists across cancels/reopens (state);
  no folder picker in composer (must move afterwards).
- **Planned changes:** None sourced.
