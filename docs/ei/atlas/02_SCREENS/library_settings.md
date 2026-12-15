# Screen: Library — settings panel

- **Name / route / entry / exit:** Panel replacing list in Library page
  (`data-testid=library-settings`). Entry: ⚙ icon. Exit: **back to
  library** (and toggle ⚙ again). Panel state persists across tab visits.
- **Purpose / job:** "Control fetching, source trust tiers, and backup."
- **Status:** REAL. Proof: `library.ts:261-295`; `CAP-library-settings`.
- **Layout today:** "LIBRARY SETTINGS" → metadata-only checkbox + label →
  "DOMAIN TIERS" rows (domain + tier `<select>` per known domain) →
  add-tier row (domain input `example.org` placeholder, tier select,
  **set**) → "SNAPSHOT" **export snapshot**, **import latest** → note text
  → **back to library**.
- **Content/data:** Tier map default (sample shown on device):
  arxiv.org Primary, github.com Established, twitter.com Social,
  wikipedia.org Established, x.com Social + owner rows. Snapshot note:
  "hash-chained JSONL in ei-home/library. A tampered line is quarantined…"
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Metadata-only checkbox | checkbox+label | Toggle no-fetch mode for new saves | `setMetadataOnly` | none | persists; notice | existing items unchanged |
  | Tier select (per domain) | Primary/Established/Social/Unrated dropdown | Re-rate that domain | `setTier` | none | cards re-label | — |
  | Add tier row | domain input + tier select + "set" | Rate a new domain | `data-lib-tier-add` | none | row appears in map | empty domain → refused/ignored UNKNOWN message |
  | Export snapshot | "export snapshot" | Write hash-chained JSONL snapshot file | `exportLibrarySnapshot`→ei-home/library | none | notice "exported N item(s) to …" | write fail → "export failed: …" |
  | Import latest | "import latest" | Import newest snapshot, quarantining bad lines | `importLibrarySnapshot` | **replaces library state** (no confirm in code) | notice with counts/quarantine | refused → keeps current, shows reason |
  | Back to library | "back to library" | Close panel | toggle off | — | list returns | — |

- **States:** Populated as above. Empty tier map: only add-row. Error:
  notice strips. Offline: tiers local; snapshot local. Busy: brief.
- **Rules/edge:** Import replaces state wholesale (designer: add confirm);
  tiers affect labelling/search weighting only, EXACT semantics in
  `library/tools.ts` (see 04_DATA).
- **Known problems:** Long domain-tier list dominates panel (walk shot);
  jargon "quarantined/hash-chained"; import destructive without confirm.
- **Planned changes:** None sourced.
