# Screen: Settings — Brain inspector (memory list + consent)

- **Name / route / entry / exit:** Settings sheet view. Entry: **brain**
  button on Providers list. Exit: **close** (sheet), record tap → detail.
- **Purpose / job:** "Show me exactly what ei remembers, and let me stop
  recording."
- **Status:** REAL. Proof: `src/ui/brain.ts:29-68`; walk: list with 2 demo
  records, consent line, counts, DNA line; `CAP-brain-list`.
- **Layout today (top→bottom):** "BRAIN" + "N records" → consent note
  (`brain-consent`: "recording: **granted/unset/denied** · turn recording
  on/off") → [corrupt banner if log untrusted] → counts mono line
  (`brain-counts`: "active A · proposed P · deleted D · log L") → DNA mono
  line (`brain-dna`: "DNA lines N [· stale]") → notice strip → record rows
  or empty note → **refresh / export snapshot / import latest / close** →
  snapshot jargon note.
- **Content/data:** Record row: "`dec-0001` · Title", meta "decision ·
  high · owner · 2026-12-14", status chip. Sample values are the seeded
  demo pair (see INDEX). DNA = derived principle lines from active
  decisions (`deriveDna`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Consent toggle | "turn recording on/off" | Grant/revoke brain recording consent | `setBrainConsentFromUi` brain.ts:134 | toggle (reversible) | label flips granted↔denied | unset initial state shown plainly |
  | Record row | id + title | Open record detail | brain_record.md | none | detail view | — |
  | Refresh | "refresh" | Reload store view | re-render | none | counts/rows update | corrupt → banner stays |
  | Export snapshot | "export snapshot" | Write hash-chained JSONL to ei-home/brain | `exportBrainSnapshot` brain.ts:98 | none | notice w/ count+path | empty → "nothing to export yet"; fail → "export failed: …" |
  | Import latest | "import latest" | Replace memory from newest snapshot | `importLatestSnapshot` brain.ts:113 | **no confirm in code** | notice w/ quarantine count | refused → keeps current + reason |
  | Close | "close" | Close Settings sheet | sheet close | — | sheet hides | — |

- **States:** First-run empty: "Nothing recorded yet. Memory records
  decisions and failures only after you confirm them." Corrupt/too-new
  log: "memory is not fully trusted: <reason>" banner, records still listed.
  Loading: append-only log reload. Offline: all local. Permission/consent
  denied: toggle shows denied; recording paths elsewhere honour it.
- **Rules/edge:** Records are never edited; status changes are new log
  events (04_DATA). Consent here governs *Brain recording*; run *traces*
  have a separate consent with **no UI** (spark.md) — two systems, one word.
- **Known problems:** Counts/DNA/log jargon unexplained; import destructive
  silently; no search/filter; proposed records (awaiting owner confirm)
  only reachable via agent confirm flow — no in-app create/confirm button
  in this inspector (creation entry UNKNOWN by design today).
- **Planned changes:** Memory-in-prompts wiring — PLANNED (`BRAIN_SPEC.md`).
