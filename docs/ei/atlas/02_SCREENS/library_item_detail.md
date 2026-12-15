# Screen: Library — item detail (panel)

- **Name / route / entry / exit:** Panel inside Library page below list
  (`data-testid=library-item-detail`). Entry: card tap, or Spark citation
  chip (jumps to Library + opens). Exit: **close** chip.
- **Purpose / job:** "Read what was saved and fix a failed save."
- **Status:** REAL. Proof: `library.ts:226-259`; `CAP-library-detail`.
- **Layout today:** Card: header "`lib-0001` · tier" + **close**; title
  (h2); mono line "domain · status"; excerpt paragraph if fetched; take
  blockquote if present. Variants: private → explanatory note, no excerpt;
  TLS-failed → mono "TLS chain untrusted (server-side)" + note + actions.
  Missing item → red strip "That item is no longer in the library (lib-…)".
- **Content/data:** Fetched excerpt (truncated by pipeline), owner take,
  tier label (Primary/Established/Social/Unrated → display text).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Close | "close" | Close panel | `data-lib-open-close` | none | panel hides | — |
  | Retry | "Retry" (TLS-failed only) | Refetch page | `fetchItem` via `data-lib-retry` | none | status cycles | fails again → same panel |
  | Save as metadata only | "save as metadata only" (failed only) | Keep link+take, drop fetch | `data-lib-mark-metadata` | none | status → metadata only | excluded from search henceforth (noted in item) |

- **States:** Populated indexed/private/failed variants above. Loading:
  status "fetching/waiting". Error: missing-item strip. Offline: status
  stays pending/retry scheduled. Permission: n/a. Success: excerpt shown.
- **Rules/edge:** Private items: text *never* fetched (login-wall/credential
  heuristic) — panel says so. TLS failure keeps link+take, discards text.
- **Known problems:** Non-TLS failures (over-cap, timeout) show generic
  detail with no Retry button (only TLS variant has actions — code asymmetry);
  excerpt plain text only, no source link button visible in panel.
- **Planned changes:** Reader/detail redesign CANDIDATE.
