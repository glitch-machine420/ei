# Screen: Library — share-intake preview sheet + saved snack

- **Name / route / entry / exit:** Modal sheet (`share-sheet`) when ei is
  opened via Android Share into ei; followed by a snack (`share-snack`).
  Entry: other app Share → ei. Exit: **Done**, snack auto-dismiss/**Undo**.
- **Purpose / job:** "Confirm this shared link (and my take) into the library."
- **Status:** REAL (device-proven E4a in repo evidence; not re-shot in
  atlas walk because it needs an OS share intent — code-proven here,
  `library.ts:378-400`, intake `initLibraryIntake` at `main.ts:74`).
- **Layout today:** Sheet: "SAVED FROM SHARE" style header (code text in
  05_MESSAGES), preview row domain+URL (`share-preview`), optional-take
  input (`share-take`, placeholder "optional take"), **Done** primary,
  **Undo**. After save: snack card with **Undo** chip.
- **Content/data:** Shared text/URL canonicalised; take preset from intake
  if provided. Sample: domain `example.com`, take "proof take one".
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Take input | "optional take" | Owner's one-line note | stored on item | edit before Done | — | — |
  | Done | "Done" | Keep item (already saved at intake in code flow) | `data-share-done` | Undo available in snack | snack + library list | bad link → refused at intake, sheet may not open UNKNOWN |
  | Undo | "Undo" | Delete just-saved item | `data-share-undo`, `deleteItem` | — | snack dismisses | — |

- **States:** Loading: fetch dot after save. Error: intake refusal message
  (05_MESSAGES). Offline: saved pending. Success: snack.
- **Rules/edge:** Shares land in last-used folder. Duplicates merge.
- **Known problems:** Two-step (sheet + snack) verbs Done/Undo unexplained;
  take field labelled with jargon "take" (defined in Glossary).
- **Planned changes:** None sourced.
