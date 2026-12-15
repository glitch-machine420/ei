# Screen: Settings — Brain record detail (+ delete confirm)

- **Name / route / entry / exit:** Settings sheet sub-views. Entry: record
  row tap (detail); **delete…** (confirm). Exit: **back** / **keep it**.
- **Purpose / job:** "Read one memory fully — including why it's believed —
  or delete it."
- **Status:** REAL. Proof: `brain.ts:71-96`; walk opened detail +
  delete-confirm testid states; `CAP-brain-record`.
- **Layout today:** Detail: kicker = record id, mono status right; title
  note (bold); text note (`brain-text`); meta mono ("kind decision ·
  confidence high [· (unverified)] · by owner · scope global"); provenance
  mono (`brain-provenance`: "traces: … / evidence: …" or "none");
  [supersedes line]; **back**, **delete…**. Confirm: "delete record"
  kicker, warning note naming id + consequences ("removes it from memory,
  from the graph and from Project DNA. This cannot be undone."), title
  note, **keep it**, primary **delete**.
- **Content/data:** Full record fields (04_DATA BrainRecord): text,
  kind/confidence/createdBy/scope, provenance trace ids + evidence refs
  (typed refs like `test:provider-logs`, `file:path#Lx-Ly`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Back | "back" | Return to inspector list | `data-brain-back` | — | list view | — |
  | Delete… | "delete…" | Open delete confirm view | `data-brain-delete` | this opens confirm | confirm view | — |
  | Keep it | "keep it" | Abort deletion | back | — | list/detail returns, record intact | — |
  | Delete (confirm) | "delete" | Append delete event; record leaves active views | `data-brain-confirm-delete` → store.delete | **irreversible** (event-sourced: counted as deleted) | notice + counts update (deleted+1) | backdrop does not dismiss; Escape cancels to list |

- **States:** Missing record → falls back to list (code). Unverified flag
  shown inline. Corrupt log banner lives on parent view. Offline: fine.
- **Rules/edge:** Delete is a log event, not erasure of history bytes —
  snapshot export includes it; "deleted" counts persist. Superseded-by
  shown when present; no UI to supersede/confirm from here today.
- **Known problems:** Provenance refs are raw ids (`tr-…`, `test:…`) with
  no tap-through (traces viewer does not exist in UI); "graph/Project DNA"
  jargon in confirm; no confirm/supersede actions for proposed records.
- **Planned changes:** Trace viewer, memory confirm flow — PLANNED/CANDIDATE.
