# Screen: Library — search field (inline panel)

- **Name / route / entry / exit:** Inline field under Library icon row
  (`data-testid=library-search`). Entry: ⌕ icon toggle. Exit: toggle again.
- **Purpose / job:** "Find a saved page by words in it or my take."
- **Status:** REAL. Proof: `library.ts:328-332`; walk opened search.
- **Layout/content:** Full-width search input, placeholder "search the
  library"; typing filters list live (local text search over title/take/
  excerpt — `filteredItems`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Search input | "search the library" | Live-filter cards | `state.search` | none | list narrows; empty filter → empty note | no semantic search (literal) |
  | ⌕ toggle | magnifier icon | Show/hide field | `data-lib-search-toggle` | none | field appears | query kept when hidden (state) |

- **States:** Empty query = full list. No-results: generic empty note
  (does not say "no matches"). Offline: fine.
- **Known problems:** No result count, no clear button; hidden query still
  filters (confusing after toggle-off in walk captures).
- **Planned changes:** None sourced.
