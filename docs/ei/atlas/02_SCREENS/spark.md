# Screen: Spark (ask / debug / build)

- **Name / route / entry / exit:** Spark, `#/spark` (default landing route,
  `src/main.ts:24`). Entry: app start, dock **spark**, citation tap comes
  *from* Library *to* Spark per selection hand-off. Exit: dock tabs;
  citation chip → Library detail.
- **Purpose / job:** "Ask ei something, or get ei to do a small task whose
  changes I approve piece by piece."
- **When/how used:** Daily, many times; one-handed typing in composer;
  approvals need reading (two hands/close look) — design for glanceable
  approve points at thumb reach.
- **Status:** REAL (ask/build/debug with a real provider; mock demo only in
  twin). Proof: `src/ui/spark.ts` whole file; device walk (mock run shown,
  dedicated seeded run `CAP-spark-done`); `src/agent/runloop.ts`.
- **Layout today (top to bottom):** Mode segmented control (ask/debug/build)
  → mode description line → [no-provider hint card if none] → composer card
  (Attach chip, scope/attachment chips, 3-row textarea, big **run** button
  bottom-right) → [advanced chips row if enabled — unreachable today] →
  run error strip → status line → assistant messages → plan card → write
  cards → Definition-of-done card. `CAP-spark-empty`, `CAP-spark-done`.
- **Content/data:** Task text (max none enforced); scope prefix built from
  attachments/folders is inserted into the sent task, shown in composer as
  chips. Assistant text may contain `[lib-NNNN]` citation chips (sample:
  `see [lib-0001] for details`). Plan: title/rationale/numbered steps.
  Write: path + unified diff hunks. Done list: 3 checks max today.
  Session persists 7 days; task text is stripped on save (`session.ts`).
- **Actions:**

  | Control | Label | Does | Engine | Confirm/undo | Feedback | Failure |
  |---|---|---|---|---|---|---|
  | Mode segments | ask/debug/build | Switch mode policy for next run | `modes.ts` MODE_POLICY via `spark.ts:290-295,334-339` | none | active pill + description changes | mode locked mid-run (busy disables run only) |
  | Attach from Library | "Attach from Library" | Toggle attach picker panel | `spark.ts:346-351` | none | picker opens below | empty library → guidance note |
  | Textarea | placeholder "ask ei to do something… (@Folder scopes the library)" | Task text; `@Name` scopes folder live | `parseFolderMentions` `spark.ts:381-393` | typing only | `@Folder` chip appears | unknown folder name → no chip, silent |
  | Run | "run" / "running…" | Start run (budget check → snapshot workspace → provider → plan/writes) | `act('run')` `spark.ts:399-442`; `AgentRun.create/start` | plan+write approvals are the confirm | status line phases; button disabled while busy | no provider → first-run note, nothing sent; budget → note (see library of dead-ends); provider error → `spark-error` strip |
  | Approve plan | "approve plan" | Allow proposed writes to be considered | `run.approvePlan()` `spark.ts:444` | this is the confirm | chip "plan approved" | path escape → blocked status |
  | Reject plan | "reject" | Stop; nothing changes | `run.rejectPlan()` | — | chip "plan rejected" | — |
  | Approve & apply | "approve & apply" | Apply that one file diff, then machine-verify | `run.approveWrite(id)` + `flushNativeWorkspace()` | per-file confirm | chip "approved"; DoD updates | flush failure → stays in memory, retried next act (`spark.ts:107-126`) |
  | Reject write | "reject" | Drop that change | `run.rejectWrite(id)` | — | status "change rejected…" | phase→rejected (see Known) |
  | Citation chip | `[lib-0001]` | Open that Library item | `openLibraryItem` `spark.ts:374-379` | none | jumps to Library detail | missing item → "no longer in the library" panel |
  | Remove attach × | "×" on chip | Detach item | `spark.ts:367-373` | none | chip disappears, re-render | — |
  | Add-a-provider (hint) | "add a provider" | Open Settings | `openSettings()` `spark.ts:343-345` | none | sheet | only when 0 providers |
  | Close picker | "close" | Close attach picker | `spark.ts:352-357` | none | panel hides | — |

- **States:**
  - *First-run:* no-provider hint + "No run yet. Add a provider…" note
    (release) / mock note (twin). No provider → run prints first-run note.
  - *Empty:* composer only, no status/messages.
  - *Loading:* button "running…", status "asking the provider…" /
    plan phases; composer remains editable but run disabled (`busy`).
  - *Populated:* messages + plan/write/DoD cards per run state; restored
    session shown display-only (approvals disabled — `restore()` nulls run,
    `spark.ts:148-155`).
  - *Error:* `spark-error` strip with message (`runError`, survives
    re-render); blocked-path status for escapes. Cause+recovery per message
    in 05_MESSAGES.
  - *Offline:* provider call fails → classified error strip; files/library
    context still visible. No offline badge (UNKNOWN intended).
  - *Permission denied:* workspace root revoked → run uses in-memory
    workspace, labelled only via unreachable advanced chips.
  - *Busy/progress:* phases `awaiting_plan`/`awaiting_write` statuses.
  - *Success:* "done — verified" + DoD pass items.
- **Rules/edge:** Reads during a run see the run-start snapshot (≤256 KB
  text, top level only, dirs skipped `spark.ts:85-98`); flush-back writes
  only diffs vs that seed. Task text never persisted (`session.ts`).
  Traces recording starts **off (no consent)** and there is **no consent
  UI** for traces (`spark.ts:133` hardcoded 'unset') — Brain consent is a
  separate system (brain_inspector.md).
- **Known problems:** Restored sessions are read-only with no explanation
  on screen; reject-one-write ends whole run (others stranded);
  advanced chips unreachable (J15); budget note points to a non-existent
  Settings control (J12); diff `@@` jargon; owner messages never shown
  (history reads one-sided); empty-task run is a silent no-op.
- **Planned changes:** Streaming render, risk tiers, skeptic reviewer,
  budget-governor UI — 06_FEATURES, specs in `docs/ei/design/specs/`.
