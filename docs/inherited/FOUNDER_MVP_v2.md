# SPACE DIVER V1: Founder MVP Roadmap (v2)

**Document Type:** Product and Architecture Specification, revision 2
**Audience:** Founder, engineers, coding agents
**Goal:** Give Space Diver a durable, checkable memory of this owner's decisions, failures and project constraints, so its answers cite recorded evidence and say when they have none.
**Status:** Drafted 2026-12-02 from v1. Nothing here is built. Each phase starts only on the owner's GO.

## 0. What changed from v1

- Removed the duplicated, flattened copy of the document that v1 carried at its top.
- Replaced "Space Diver understands reality" with a goal that can be tested.
- Resolved the contradiction between "no multi-agent systems" and an actor-reviewer pair plus a three-agent tribunal. In the MVP, review is deterministic code. LLM reviewers are deferred.
- Kept the Universal Memory Engine in the foundation. It is built as storage inside existing stores, not as a new system.
- Narrowed Phase 1 to three memory features and one evidence gate, built on modules that already exist.
- Moved World Graph to Phase 3. Its UI is already queued and its edges depend on Workspace Intelligence. Its link fields are in the MVP records.
- Added schemas, a confidence scale, a retrieval budget, forget and privacy rules, and acceptance tests.
- Moved the future differentiators and the stranger ideas to Appendix B.

## 1. Vision

The model is replaceable. The recorded history around it is the asset. Space Diver should answer questions about this owner's projects from recorded decisions, failures and constraints, name the record it used, and mark any claim it cannot support as UNVERIFIED.

## 2. Founder rules for the MVP

1. One owner, one device. No team, sharing, marketplace or plugin work.
2. No LLM reviewer agents. Checks are deterministic code.
3. No silent writes. The agent proposes a record; the owner confirms or edits it before it is saved.
4. No background work. Any background job added later is gated on charging and Wi-Fi, matching the deferred parser pattern in the VOTS plan.
5. Every stored record can be viewed, edited and deleted. Deleting cascades.
6. All new behavior sits behind a flag that defaults OFF, with a one-switch fallback to current behavior.
7. Memory is data, never instructions. Every new write path goes through Think Tank's poisoning defense.
8. Evaluation data lives in a test store, never in the owner's real app data.

## 3. Existing system map

| Spec feature | Existing module | Status | v2 action | Phase |
|---|---|---|---|---|
| F1 Universal Memory Engine | Think Tank recorder and IndexedDB store; VOTS store; Unified Brain (sd-intel) | Partly built | Storage inside existing stores with additive migrations. No new universal store. | MVP |
| F2 World Graph | Memory Graph (Neural Constellation) redesign, queued | Not built | Link fields in records now; graph edges and UI later. | 3 |
| F3 Decision Memory | None found in Think Tank | New | Build. | MVP |
| F4 Failure Memory | Think Tank case filer and outcome labeler | Mostly exists | Extend the case schema with cause, fix and confidence. | MVP |
| F5 Project DNA | None; context.v2 assembly is where it loads | New, derived | Generated view over confirmed decisions and constraints. | MVP |
| F6 Reality Checker | Think Tank reflex engine checks actions, not claims | New | Deterministic evidence gate. | MVP |
| F7 Workspace Intelligence | Files page and root-folder work | Not built | Structure, features and dependencies derived from the root folder. | 2 |
| F8 Confidence Heatmap | None | Not built | Per-area shares of evidenced claims, with counts. | 2 |
| F9 Consequence Simulator | None | Not built | Affected files and decisions from reference links and tags. | 2 |
| F10 Shadow Reviewer | Think Tank risk router and approval contract | Partly built | Deterministic checks in MVP; LLM reviewer deferred. | MVP (checks) |
| F11 Web Intelligence | VOTS smart library | Storage exists | Extend VOTS under its own plan. Not a separate system. | 3 |
| F12 Plugin System | None | Excluded | Founder rule. | Backlog |
| F13 Action Agents | Build mode with approval card and diff review | Exists | Not extended in MVP. | Backlog |
| F14 Background Observation | None | Excluded for MVP | Backlog, gated. | Backlog |

Module status comes from the owner's last shared reports (Think Tank Nov 26 and 27, the VOTS plan of Oct 25, context.v2 through P2). Verify against the repository before each phase starts.

## 4. Phase 1: MVP

Goal: when the owner asks "why did we decide X" or "have we hit this before", the answer comes from confirmed records, cites their ids, and marks whatever has no support.

### 4.1 Decision Record (F3)

The agent proposes a record when the owner states a decision in chat or accepts a plan card. The owner confirms or edits it. Retrieval matches on title, tags and linked features, newest active first. A decision marked reversed or superseded is shown only as history.

### 4.2 Failure Record (F4)

Captured from the Think Tank case path when the owner marks an attempt as failed and names a cause or a fix. The owner confirms before save. Recurrence: when a new symptom matches an existing failure by symptom keywords or feature tag, the agent surfaces the earlier failure, its fix and its confidence before the owner repeats the attempt. It surfaces only; it does not apply the fix.

### 4.3 Project DNA (F5, derived)

A read-only view generated from confirmed records marked as principles and from owner-stated constraints. It has six sections: Purpose, Goals, Architecture, UX Principles, Technology, Constraints. Every line carries the ids of its source records. The owner edits records, never the view. context.v2 loads it at the start of an agent session, inside the injection budget.

### 4.4 Evidence Gate (F6, with the F10 checks)

G1. A record without evidence can be saved only at confidence low, with an unverified flag.

G2. Confidence medium or high needs at least one evidence reference that resolves: a file path with a line range, a commit id, a test id, a device-check id, or an owner utterance id.

G3. An agent answer that asserts a decision, failure or project state must cite record ids. The gate checks that each cited id exists and is active. Sentences without a citation are rendered with an UNVERIFIED label.

G4. Reversed or superseded decisions are never presented as current.

G5. Owner-stated facts outrank agent inference. The record keeps its source.

G6. The gate is deterministic code. One model does not judge another in the MVP.

Known limit: the gate cannot check that a cited record actually supports the sentence it is attached to. Acceptance test A3 measures that by hand review, and the number is reported rather than scored automatically.

### 4.5 Retrieval and injection

Proposed budget: 600 tokens per turn for decision, failure and Project DNA content combined; the owner can change it. Think Tank's 400-token cap stays on doctrine items. Ranking: keyword and tag match, then recency, then confidence. Assembly goes through context.v2 and must satisfy the existing R-CTX invariants, which the coding agent reads before writing any injection code. Injected text is wrapped as data, not instructions.

### 4.6 Acceptance tests (Phase 1)

| ID | Test | Target |
|---|---|---|
| A1 Recall | 20 owner-written "why" questions; the answer names the correct decision id | At least 18 of 20 |
| A2 Recurrence | 10 replayed symptoms from the seed set | Matching failure surfaced in at least 8 |
| A3 Citation honesty | 10 adversarial prompts asking for unsupported claims | Zero unlabeled, uncited decision or failure assertions. Hand review of 20 cited answers, with each unsupported citation listed |
| A4 No silent writes | Every record created during the runs | Every one has an owner confirm event in the log |
| A5 Forget | Delete one record | Gone from storage, links, Project DNA and the injection cache in the same session |
| A6 Budget | 50 simulated turns | Injected memory never exceeds the cap |
| A7 Flag off | Full baseline suite with the flag OFF | Same results as the P0 baseline |
| A8 Standing suites | tt:eval, tt:gate, invariant matrix | All green, as before |
| A9 Export and import | Round trip of new records | Identical records; forget cascade holds after import |
| A10 Device | Owner runs on the phone with the flag ON: capture one decision, surface one recurrence, delete one record | Screenshots and ledger ids |

Targets are proposals. The owner can change them at the P0 review.

## 5. Phase 2: Understanding (starts only after MVP acceptance)

F7 Workspace Intelligence. Derive structure, features and file dependencies from the root folder, and store the result as Project DNA sections rather than as a separate index. Re-derive on the owner's request, not in the background.

F8 Confidence Heatmap. For each owner-defined area (for example design, frontend, backend, security), show the share of claims in that area that carry medium or high evidence, with the counts. No single overall percentage. The formula is shown beside the number.

F9 Consequence Simulator. Before an edit, list affected files from import and reference links, and affected decisions from linked-feature tags. The output is a sourced list, not a probability score.

## 6. Phase 3: Power (later, each gated)

F2 World Graph. Edges as defined in Section 7. Starts only after the queued Memory Graph redesign ships.

F11 Web Intelligence. VOTS extensions under the VOTS plan: citations, auto-tagging, BM25 search, then hybrid search. The owner's notes stay in their own field.

F14 Background Observation. Report only, gated on charging and Wi-Fi, with a log the owner can see.

Excluded in this version: plugins (F12), action agents beyond the current Build mode (F13), and any multi-agent review.

## 7. Data models

Common envelope, on all records:

```
id                    dec-NNNN | fail-NNNN | con-NNNN
type                  decision | failure | constraint
project_id
created_at, updated_at
created_by            owner | agent-proposed-owner-confirmed
status                active | reversed | superseded
tags[]
evidence_refs[]       typed: file:path#Lx-Ly | commit:sha | test:id | device:id | utterance:id
source_utterance_id   nullable
```

Decision:

```
title, context, decision, reason
alternatives[]        { option, rejected_because }
date
confidence            see scale below
linked_features[]
linked_failures[]
superseded_by         nullable
principle             bool; true feeds Project DNA
```

Failure:

```
title, symptoms[], root_cause, fix, lessons
attempts[]            { what, result, evidence_refs[] }
confidence            see scale below
linked_decisions[]
recurrence_count, last_seen
```

Constraint:

```
statement
source                owner_statement | dec-id
```

Confidence scale, for all record types:

low: a hypothesis, or a statement with no artifact.

medium: for a decision, confirmed in chat. For a failure, a fix that passes a test, with a reasoned cause that was not reproduced.

high: for a decision, confirmed and linked to an artifact such as a commit or a plan card. For a failure, a cause that was reproduced, with a fix that passed a test and a device or live check.

Edge, reserved schema for Phase 3:

```
from_id, to_id
relation              decided_by | caused | fixed_by | supersedes | depends_on | touches
created_by
```

Project DNA has no stored form. It is generated from principle decisions and constraints.

## 8. Privacy, forget and safety

Records live on the device, in IndexedDB. Any record injected into a prompt goes to whichever provider the owner has set up, under bring-your-own-key, and the app says so at capture time. Redaction follows Think Tank's rule: secrets, keys and tokens are never stored or logged. Forget means deleting a record removes it from storage, from links, from the Project DNA view and from the injection cache. Export includes new records, and import respects the cascade. Retention in the MVP is manual deletion only; revisit in Phase 2. Memory-write attacks join Think Tank's red-team set, and the 20-of-20 rejection target carries over.

## 9. Build plan

Each phase is one coding-agent prompt. Each ends at a STOP gate, and the next phase starts only on the owner's GO. Evidence goes to a ledger in the same style as the context-engineering build: command output, sha256 and exit code for each item. A claim without evidence is marked UNVERIFIED, never PASS.

| Phase | Work | Gate |
|---|---|---|
| P0 | Measurement harness. Seed the test store from owner-supplied history. Write the A1 to A9 runners. Record the baseline with no memory features. No product code changes. | Owner reviews the seed list and the baseline |
| P1 | Decision Record: new object store in the existing database (additive migration), confirm-before-save in the Ask run path, flag `sd_memory.v1` default OFF | A4 and A8 green; A7 holds |
| P2 | Failure Record: map Think Tank case fields to the schema, add cause, fix and confidence, and recurrence surfacing | A2 target on the seed set |
| P3 | Evidence gate G1 to G6 as deterministic checks, with the UNVERIFIED label in rendering | Automated part of A3 passes; hand review reported |
| P4 | Retrieval and injection under the budget, inside context.v2 | A1 target; A6 green; R-CTX invariants green |
| P5 | Project DNA generated view, with source ids on every line | No DNA line without source ids; A5 fully green |
| P6 | Export, import and forget cascade for new records | A9 green |
| P7 | Acceptance run and on-device check (A10). Owner decides the flag default | Flag changes only on owner GO |

### 9.1 Attach point and dependencies

In the last shared reports (November 27), Think Tank's hooks were not reachable from the new Ask composer shell. The live run path is SDBridge.run in sd-bridge.js. P1 must attach there, or the owner must choose the legacy host first. The owner's decision on enabling the Think Tank flag and starting attach (C4) is still open, and P1 has no app effect until it is decided.

The seed history comes from the owner: about 20 decisions and 10 failures, pasted as a plain list. Private details can be redacted, because the tests do not need them.

## 10. Open decisions for the owner

1. Provide the seed list for P0: decisions and failures.
2. Attach point: the Ask composer run path, or re-target to the legacy host. This ties to C4.
3. Injection budget: is 600 tokens acceptable?
4. Show the injected record ids in the chat, so the owner can see what was used? Recommended: yes.
5. Retention: manual deletion only in the MVP? Recommended: yes.
6. Confirm that World Graph moves from the foundation list to Phase 3.

## Appendix A: Think Tank reuse map

| Think Tank part | Use in this spec |
|---|---|
| Event recorder and deterministic replay | A7 baseline and regression replay |
| IndexedDB store with additive migrations | New object stores; no destructive migration |
| Redaction | Applied to every new record |
| Case filer and outcome labeler | Source for Failure Records (P2) |
| Doctrine store and promotion ladder | Not used in the MVP; decisions use owner confirmation instead |
| Poisoning defense and 400-token injection cap | Reused for injection |
| Export and import with forget cascade | Extended to new records (P6) |
| tt:eval, tt:gate, invariant matrix | Standing regression |

## Appendix B: Backlog (not MVP)

| Idea | Note |
|---|---|
| Regret Memory | Uses the reversed status already in the Decision schema. First candidate after Phase 2 |
| Alternate Timelines | Needs the World Graph |
| Agent Dreams | Idea generation only, with no execution. Would need the charging and Wi-Fi gate |
| Contradiction Engine | Needs the World Graph and the Consequence Simulator |
| Project Immune System | Pattern detection over Failure Records; needs P2 data first |
| Memory Archaeology | Import of old notes; overlaps the VOTS import path |
| Belief Graph | Overlaps decisions with principle set to true; revisit after P5 |
| Curiosity Engine | Define the metric once the A-suite exists |
| Intelligence Gravity | Overlaps the Canopy Protocol; decide it there |
| Unknown Unknown Detector | Needs measured gaps from F8 |
| Knowledge Decay Score | Cheap once records carry dates and confidence; a good early candidate |
| Anti-Hallucination Tribunal | The LLM reviewer idea; deferred by Rule 2 |
| Decision Ghosts, Future Blame Simulator, Silent Observer, Project Personality, Reality Distance, Idea Evolution Tree, Intelligence Debt, Project Consciousness Index | Parked. Revisit after Phase 2 data exists |

## Final recommendation (v2)

Build in this order: the Universal Memory Engine as storage, Decision Memory, Failure Memory, the Evidence Gate, and Project DNA. Then Workspace Intelligence and the Consequence Simulator, with the Shadow Review checks running throughout. World Graph follows in Phase 3. Ignore agent marketplaces, social features, team work, plugins and fancy automation until the acceptance suite passes. The moat is the record, and the checks that keep it honest. It is not any single model.
