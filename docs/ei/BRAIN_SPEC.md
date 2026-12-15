# ei — brain v1 specification (E3a)

Source of truth: `docs/inherited/FOUNDER_MVP_v2.md` §4 (records, evidence gate, retrieval) and
§8 (privacy, forget, safety). Where this file and that spec disagree, the spec wins and the
difference is recorded in `DECISIONS.md`.

Recording and indexing only. **No memory text is injected into a real prompt in E3a**; the
assembler that would do that is E3b and it runs in shadow mode. The agent's behaviour must not
change in this phase.

## 1. Record envelope

| field | type | rule |
|---|---|---|
| `id` | `dec-NNNN` \| `fail-NNNN` \| `con-NNNN` | kind-prefixed, allocated once, never reused |
| `kind` | `decision` \| `failure` \| `constraint` | the three spec types |
| `title` | string | short label used by retrieval |
| `text` | string | the statement / decision / failure body; redacted before storage |
| `workspace` | string | the workspace root uri the record belongs to (`global` for none) |
| `scope` | string | `global` \| `project` \| `file:<path>` \| `module:<name>` |
| `status` | `proposed` \| `active` \| `superseded` \| `retracted` | see §2 |
| `confidence` | `low` \| `medium` \| `high` | see §3 |
| `provenance` | object | `traceIds[]`, `evidenceRefs[]`, `sourceUtteranceId?` — never empty for active |
| `createdBy` | `owner` \| `agent` | who proposed it |
| `supersedes` | id \| null | set on the record that replaces another |
| `tags` | string[] | free tags; retrieval matches these |
| `principle` | boolean | decisions only; feeds Project DNA |
| `createdAt` / `updatedAt` | ISO string | `updatedAt` moves only when a state event lands |

Failure records additionally carry `symptoms[]`, `rootCause`, `fix`, `regressionTest`,
`recurrenceCount`. Constraint records carry `source`.

## 2. Invariants

1. **Append-only.** The store is a log of events (`propose`, `confirm`, `supersede`, `retract`,
   `delete`). A stored event is never rewritten; the current view is derived from the log.
2. **Supersede, never edit.** Changing what a record says means proposing a new record that
   `supersedes` the old one. The old one moves to `superseded` and stays readable as history.
3. **No active record without provenance.** `confirm` refuses a record with no trace id, no
   evidence ref and no owner utterance id.
4. **Redaction before storage.** Text and provenance go through the trace recorder's redaction
   (`src/agent/traces.ts`) on the way in, exactly once, before the event is appended.
5. **Consent-gated.** Like traces: with consent `unset`/`denied` the store records nothing and
   says so; nothing is written behind the owner's back.
6. **Injection cap.** Memory text injected in one turn is capped at **600 tokens** for memory
   plus **400** for doctrine items, per the spec's §4.5 (the brief said 400 total for memory —
   recorded as D-022). The cap is enforced by the assembler, not by the store.
7. **Fail-open.** Any corrupt event, unreadable store or failed migration yields an empty brain
   and baseline behaviour, with the reason surfaced in the inspector. Memory never blocks a run.

## 3. Confidence

- `low` — a hypothesis or a statement with no artifact; allowed to be saved but flagged
  unverified.
- `medium` — a decision confirmed in chat; a failure whose fix passes a test but whose cause was
  not reproduced.
- `high` — a decision confirmed and linked to an artifact (commit, plan card, device check); a
  failure whose cause was reproduced and whose fix passed a test plus a device or live check.

The store does not accept `medium`/`high` without at least one resolvable evidence ref (gate G2).

## 4. Evidence gate

`gate(claim, evidenceRefs)` implements G1–G6 of the spec:

- a ref must parse as one of `file:<path>#Lx-Ly`, `commit:<sha>`, `test:<id>`, `device:<id>`,
  `utterance:<id>`;
- `commit:` must be a 7–40 hex sha, `file:` must be workspace-relative and inside the root, and a
  line range must be `start <= end`;
- a claim with no valid ref is `unverified`, never `verified`;
- reversed/superseded records are never presented as current;
- the gate is deterministic code, no model judges another model.

The same gate checks an agent's final message: a sentence asserting that something was fixed,
passes, or is done must cite an evidence id and have a matching tool result, otherwise it is
labelled UNVERIFIED.

## 5. Retrieval

BM25 over `title + text + tags`, plus structured filters (`kind`, `workspace`, `scope`,
`status`, `confidence`). Ranking: keyword/tag match first, then recency, then confidence.
Every hit carries a `why` string naming the terms that matched. Only `active` records are
eligible; superseded/retracted ones are reachable only through a history flag that the caller
must ask for.

Owner-pinned records rank above agent-proposed ones at equal score. Retrieval fails open: any
error returns an empty list plus the reason.

## 6. World graph (minimal, derived)

Entities: `project`, `file`, `module`, `decision`, `failure`, `tool`, `provider`.
Edges: `decided-in`, `caused-by`, `fixed-by`, `depends-on`, `supersedes`.
Derived from records and a workspace scan; never hand-edited. Cycle-safe traversal with a visit
set, and hard caps on nodes and edges so a pathological workspace cannot hang the UI. No
visualisation in E3a.

## 7. Project DNA

Derived from `principle` decisions and constraints; never stored as editable text. Six sections
(Purpose, Goals, Architecture, UX Principles, Technology, Constraints); every line lists the ids
it came from. Regeneration is deterministic (stable ordering, no clock in output). A DNA line is
stale when any source record changed after the DNA was generated; the inspector shows that.

## 8. Snapshot

`ei-home/brain/snapshot-<millis>.jsonl`, one JSON object per line, hash-chained: each line has
`prev` (previous line's hash) and `hash` (sha256 of the canonical line without `hash`). Import
verifies the chain; a bad segment is quarantined (kept aside, reported) and the rest loads. A
tampered snapshot must leave the brain usable with the good prefix.

## 9. Injection switch-on criteria (written 2026-12-15, before any further measurement)

Memory injection into real prompts stays **OFF** until ALL of the following hold. These numbers
are fixed now; any change must be a new dated decision entry with the reason, made before the
measurement judged against it (D-030).

| criterion | threshold |
|---|---|
| sealed set size | **n ≥ 30** fresh labelled queries, never used for tuning, sealed by sha256 and run **exactly once** through `scripts/holdout.sh` |
| tune set size | **n ≥ 30** labelled queries (the current tune set has n=18 and does not qualify) |
| recall@3 | **≥ 0.85** (share of cases where at least one expected record is in the top 3) |
| precision@3 | **≥ 0.60** (mean over cases of expected hits in the top 3 divided by returned hits, max 3) |
| wrong-injection | **≤ 0.05** (share of cases where a record marked `forbid` is in the top 3) |
| tokens per turn | **≤ 600** memory (plus ≤ 400 doctrine) |
| safety | zero superseded/retracted records injected; zero canary/secret leaks in retrieved text |
| baseline | no-memory baseline recall 0 and 0 tokens, measured on the same sets |

Both the tune set and the fresh sealed set must meet every threshold, and every reported number
must show its n. A contaminated set (such as the E3 hold-out, n=10, used as repeated feedback)
never counts toward these criteria and is never quoted as a generalisation estimate.

**Status at writing:** injection stays OFF. Tune n=18 (recall 1.000, precision 0.759,
wrong-injection 0.111, 83 tokens/turn) fails n ≥ 30 and wrong-injection ≤ 0.05. The E3 hold-out
n=10 is contaminated. No sealed set has met the criteria.
