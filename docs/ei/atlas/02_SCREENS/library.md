# Screen: Library (list)

- **Name / route / entry / exit:** Library tab, `#/library`. Entry: dock
  **library**, OS share-to-ei, Spark citation chip. Exit: dock tabs; card
  tap → item detail panel on same page; **Ask agent with these** → Spark.
- **Purpose / job:** "Everything I saved is here, searchable, and usable
  as context for questions."
- **When/how used:** Daily saves (share) and later reading/asking;
  one-handed scroll; selection actions at bottom bar.
- **Status:** REAL. Proof: `src/ui/library.ts`; device walk (list with
  seeded items, folders, search/settings/composer all opened);
  `CAP-library-list`. Fetch engine REAL with honest failure classes.
- **Layout today (top→bottom):** Icon row right: search ⌕, settings ⚙ →
  [search field if open] → [notice strip] → folder chips row (All, folders…,
  **+**) → selection bar if any selected → groups Today/Yesterday/Earlier:
  cards (letter tile, domain·time, title, take quote, tier chip, status
  dot, **select/move/delete**) → detail panel if an item is open →
  collapsed composer pill at bottom ("Paste a link or share to ei") which
  expands in place (library_composer.md). Settings panel replaces content
  when open (library_settings.md).
- **Content/data:** Sample card: `E · example.com · 14:55`, title
  "example.com" (fetched title else domain — never the take), take in
  italic quote, tier "NO RATING YET", green dot. Limits: page body cap
  2 MB native; excerpt stored truncated (pipeline); folders unlimited in
  UI code.
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Card tap | card body | Open detail panel | `data-lib-card` → state.openId | none | detail card appears below list | detail: library_item_detail.md |
  | Select | "select"/"✓" | Toggle in selection set | library.ts selection | toggle | selbar "N selected" + Ask button | — |
  | Move (card) | "move" | Open move sheet for that item | library_move_sheet.md | none | sheet | — |
  | Delete (card) | "delete" | Delete item immediately | `library().deleteItem` | **no confirm** — undo snack instead | undo strip offers Undo | offline fine |
  | Folder chip | All / folder name | Filter list | `data-lib-folder` | none | list refilters, chip active | empty → empty note |
  | + chip | "+" (aria new folder) | OS prompt `window.prompt('folder name')` (library.ts:558) → create folder | `addFolder` | prompt Cancel = abort | "folder <name> added" notice | refused → reason in notice |
  | Search ⌕ | icon | Toggle search field | library_search.md | none | field slides in | — |
  | Settings ⚙ | icon | Toggle settings panel | library_settings.md | none | panel replaces list | — |
  | Ask agent with these | "Ask agent with these" | Jump to Spark with selection attached | `setAskWithSelection` library.ts:205 | none | Spark composer shows chips | Spark mount consumes it |
  | Selbar move/delete/clear | move/delete/clear | Bulk ops on selection | move sheet / delete+undo | delete: undo snack | count updates | — |
  | Undo (snack) | "Undo" | Restore just-deleted item | `data-lib-undo` library.ts:316-318 | — | item returns | after snack dismissed: gone |
  | Composer pill | "Paste a link or share to ei" | Expand composer | library_composer.md | none | form opens | — |

- **States:** First-run/empty: "No links here yet…" note naming the folder
  it will save into. Loading: fetch status dots (hollow=waiting, filled=
  indexed; labels "waiting to fetch/fetching/indexed/metadata only/
  private/failed/retry scheduled/TLS chain untrusted"). Populated: cards.
  Error: per-item failed notes + detail recovery (J13). Offline: saves
  queue as pending; fetch retries scheduled. Permission: none needed.
  Busy: drain of scheduled fetches in background. Success: dot + title.
- **Rules/edge:** Dedupes by canonical URL (re-add merges, may show
  "retry scheduled"). Private/credential-looking links never fetched.
  Metadata-only mode stores no page text. Title is never derived from the
  owner's take (honesty rule in code).
- **Known problems:** Card-op buttons (select/move/delete) duplicate
  whole functions of selbar; panel state (settings/search/composer)
  persists across tab switches (captures caught this); delete has no
  confirm (undo window only); tier "NO RATING YET" on every new item is
  noise; failed-fetch reason hidden until detail opened.
- **Planned changes:** Tier-first browsing, reader view — CANDIDATE
  (06_FEATURES); spec `docs/ei/design/specs/` library items.
