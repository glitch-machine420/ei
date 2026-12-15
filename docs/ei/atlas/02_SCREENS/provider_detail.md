# Screen: Settings — Provider detail

- **Name / route / entry / exit:** Settings sheet view. Entry: provider row
  tap on list. Exit: **back** to list; **delete** → confirm sub-view.
- **Purpose / job:** "Is this provider's key good, which model runs, and
  what can it do?"
- **Status:** REAL. Proof: `settings.ts:177-210` renderDetail + wire;
  walk opened detail (`key-status`, `default-model`, `validate-result`,
  `no-mic`, `models-empty` testids present); `CAP-provider-detail`.
- **Layout today (top→bottom):** Provider name + kind → key/model/endpoint
  KV rows → verdict strip if any → **validate**, **refresh models**,
  danger **delete**, **back** → capability chips + mic chip → model search
  field → "N of M models · fetched Xm ago / not fetched yet" → model list
  (● = default) or empty note.
- **Content/data:** Key status `saved ····wxyz`/`no key saved`; endpoint
  base URL; model list from provider (cached 30 min, max 200 rendered,
  filter by name). Mic chip disabled when provider claims STT ("adapters
  land later" — honest stub), else "no speech-to-text".
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Validate | "validate" | Re-check stored key with one GET | `runValidation`→`validateProvider` | none | verdict strip (valid/bad-key/unreachable…) | classified text; can keep provider anyway |
  | Refresh models | "refresh models" | Fetch model list now | `fetchModels(force)` native httpGet | none | age text + list | failure → verdict; old cache kept UNKNOWN |
  | Model row | model label + id | Set as default model | `pickModel` | none | ● moves; header chip updates | no key/no models → empty note guides to validate |
  | Model search | "find a model" (placeholder "filter by name") | Filter list locally | `state.search` | none | count line updates | — |
  | Delete | "delete" danger | Open confirm sub-view | `data-delete` | delete-for-good confirm inside | confirm view | backdrop/Escape cancels confirm |
  | Delete for good | "delete for good" | Destroy key, clear cache+record | `deleteProvider` | irreversible | back to list + notice | — |
  | Cancel (confirm) | "cancel" | Back to detail | `data-open` | — | detail returns | — |
  | Back | "back" | Return to list | `data-view=list` | — | list | — |

- **States:** First-run (new provider): "No model list yet…" + "none picked".
  Loading: buttons disabled while busy. Error: verdict strip. Offline:
  validate unreachable-classified. Success: valid verdict + model ●.
- **Rules/edge:** Mic button is disabled-but-visible when the catalogue/
  API claims speech capability — labelled honest stub, not functional.
  Capability chips carry source in `title` ("source: api/registry/user/
  unknown").
- **Known problems:** Two fetch verbs (validate vs refresh) unexplained;
  200-row cap silent; warn-text for "models differ from catalogue" exists
  in spec (catalogueWarnings) but rendering UNKNOWN in current detail —
  check code: catalogue hookup absent in settings.ts (PLANNED picker).
- **Planned changes:** Catalogue-backed picker + capability editor —
  PLANNED (V4 catalogue pending UI, `catalogue.ts:11-14`).
