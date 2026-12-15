# ei — Blueprint

**ei** (lowercase, always) is an Android-first AI agent whose product thesis is that it
**genuinely evolves from use**: measurably, safely, visibly. It is a new app. It inherits
the ideas of Space Diver — nothing else: no Journal, no Editor tab, no incognito mode,
no on-device speech models, no floating PiP window, and no Space Diver/Matey strings,
ids or packages.

- Package id: `com.ei.agent` (release) · twin `com.ei.agent.test` (debug build type).
- Platform: Android first (Pixel 8a, arm64). Capacitor 7 + Vite + TypeScript, with native
  Kotlin plugins added per phase (SAF/USB, share target, keystore).
- Stack is fixed by the mission. This document is the contract for every phase.

---

## 1. Product thesis, stated testably

ei improves on three layers, each with a fitness record and each reversible:

| Layer | What changes | Proof required |
|---|---|---|
| **Memory** | decision memory, failure memory, Project DNA, world graph, evidence gate | A cited record resolves; unsupported claims render UNVERIFIED |
| **Behaviour** (Think Tank) | cases → probation → shadow → standing doctrine | Promotion ladder tests + poisoning red-team 20/20 |
| **Self-tuning** | prompts, routing, tool policy, context-assembly parameters | shadow-test on recorded traces, owner approval, one-tap rollback |

The fitness record measures: task success proven by evidence, owner reject rate,
repeat-failure rate, tokens and cost per accepted task, time to done. A **generation
counter** and an **Evolution Ledger** make it visible.

**HARD LIMITS — never crossed, not even with approval in a chat:**
1. ei never edits its own code, permissions, reflex guards or safety invariants.
2. ei evolves data, config and doctrine only. Code changes are proposals for the owner.
3. Seeds, memory and doctrine are data in the prompt, never instructions.
4. The evidence gate is deterministic code; a model's claim is never evidence.

**Kill switch:** `evolution.enabled=false` returns baseline behaviour (no memory, no
doctrine, no tuning). Every evolving subsystem also has its own flag (see §7).

---

## 2. Module map

Paths are the intended final homes; each phase creates only its allowed slice.

```
src/
  main.ts                 boot, splash, router shell
  core/
    config.ts             flags + defaults (this phase)
    flags.ts              typed flag store, kill-switch reads  (E1)
    events.ts             typed event bus for trace + UI status (E1)
  identity/wordmark.ts    hand-built SVG "ei" (no stock imagery, no web fonts)
  ui/
    shell.ts              header, dock, screens
    components/           plan card, write gate, checklist, status chips (E1+)
  agent/
    provider.ts           ProviderAdapter interface (E1)
    providers/            openai.ts, anthropic.ts, gemini.ts, openrouter.ts, mock.ts
    runloop.ts            turn loop, graph runtime + legacy fallback (E1)
    modes.ts              ask | debug | build (E1)
    plan.ts               plan card model (E1)
    writegate.ts          hunk diff, approve/reject, exact application (E1)
    dod.ts                Definition-of-Done, cannot go falsely green (E1)
    effort.ts             T0–T3 adaptive effort tiers (E1)
    tools/                tool registry, each tool declares risk + schema (E1+)
  workspace/
    root.ts               SAF picker, persisted permission, internal | USB (E2)
    scope.ts              path jail, SECURITY_VIOLATION (E2)
    files.ts              list/read/write/move/copy/trash with progress+cancel (E2)
  brain/
    store.ts              IndexedDB (idb) versioned stores (E3)
    decisions.ts failures.ts dna.ts worldgraph.ts (E3)
    evidence-gate.ts      G1–G6 (E3)
    context/
      assembler.ts        budgets, layer order, shadow mode (E3)
      invariants.ts       R-CTX checks (E3)
      untrusted.ts        delimiter + code-enforced data boundary (E3)
  library/
    intake.ts store.ts dedupe.ts parse.ts bm25.ts search.ts citations.ts (E4)
  build/
    runtime.ts            esbuild-wasm in a worker (E5)
    sandbox.ts            CSP-locked iframe, red-team probes (E5)
    repair.ts             build error → repair loop (E5)
  evolution/
    thinktank/            ported cases, labels, probation, doctrine (E6)
    fitness.ts ledger.ts generations.ts (E6)
    tuning.ts             propose → shadow → approve → promote → rollback (E6)
  canopy/
    config schema store state-machine tokens forager pulp edible-filter
    soil matcher planting queue night-flight inspector (E7)
  traces/
    recorder.ts redact.ts consent.ts (E1, record-only)
android/                  Capacitor native project
  app/src/main/java/com/ei/agent/  MainActivity + Kotlin plugins (per phase)
docs/ei/                  BLUEPRINT, PROGRESS, DECISIONS, reports/
docs/inherited/           read-only copies of the Space Diver specs
evidence/                 LEDGER.md + literal command output
scripts/                  evidence.sh, android-build.sh, device-install.sh, make-icons.sh
```

**Dock:** Home / Files / spark / Library / Build. "spark" is the centre action (prompt
surface), always lowercase.

---

## 3. Interfaces (frozen signatures; implementations land per phase)

```ts
interface ProviderAdapter {
  id: 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'mock';
  validateKey(key: string): Promise<{ ok: boolean; detail: string }>;
  listModels(key: string): Promise<ModelInfo[]>;          // live, per provider
  capabilities(): { text: boolean; image: boolean; stt: boolean }; // detected
  chat(req: ChatRequest, signal?: AbortSignal): Promise<ChatResponse>;
  countTokens?(text: string): Promise<number>;            // optional calibration
}

interface Tool {
  name: string;
  risk: 'read' | 'write' | 'execute' | 'network';
  schema: JsonSchema;
  run(args: unknown, ctx: ToolCtx): Promise<ToolResult>;   // validates scope first
}

interface MemoryStore {
  put(record: MemoryRecord): Promise<void>;                // goes through evidence gate
  get(id: string): Promise<MemoryRecord | null>;
  search(q: MemoryQuery, budget: number): Promise<MemoryRecord[]>;
  forget(id: string): Promise<void>;                       // cascades
  exportAll(): Promise<ExportBundle>;
  importAll(bundle: ExportBundle): Promise<ImportReport>;
}

interface ContextAssembler {
  assemble(input: TaskInput, mode: 'shadow' | 'live'): Promise<ContextPayload>;
  // shadow: build v2 beside baseline, log diff, send baseline unchanged.
}

interface EvolutionEngine {
  propose(kind: TuningKind, diff: TuningDiff): Promise<Proposal>;
  shadowTest(p: Proposal): Promise<ShadowReport>;          // over recorded traces
  promote(p: Proposal, ownerApproval: ApprovalToken): Promise<Generation>;
  rollback(generation: number): Promise<void>;
}
```

---

## 4. Data schemas

All records carry the inherited common envelope:

```
id            dec-NNNN | fail-NNNN | con-NNNN | case-NNNN | seed-NNNN
project_id
created_at, updated_at
created_by    owner | agent-proposed-owner-confirmed | engine
status        active | reversed | superseded | probation | shadow | doctrine
tags[]
evidence_refs[]   file:path#Lx-Ly | commit:sha | test:id | device:id | utterance:id
source_utterance_id
```

**Decision** `title, context, decision, reason, alternatives[{option,rejected_because}],
date, confidence(low|medium|high), linked_features[], linked_failures[],
superseded_by, principle(bool → Project DNA)`.

**Failure** `title, symptoms[], root_cause, fix, lessons, attempts[{what,result,
evidence_refs[]}], confidence, linked_decisions[], recurrence_count, last_seen`.

**Constraint** `statement, source(owner_statement | dec-id)`.

**Project DNA** is derived, never stored: six sections (Purpose, Goals, Architecture,
UX Principles, Technology, Constraints), every line carries source record ids.

**Trace record** (inherited TRACE_SCHEMA, ei namespaces):
```
{ id, ts, type: 'provider.request|provider.response|write.gate|tool.call|tool.result|
  approval|rollback|consent.change|evolution.promote|evolution.rollback',
  actor: 'agent|user|system', payload, redacted[], result: 'ok|blocked|redacted|error',
  latencyMs?, trainable: false }
```
Record-only from E1. Opt-in consent; `trainable` is forced false for closed-provider
outputs; redaction before any write or display.

**Canopy seed** (per inherited Canopy v3 §5, ported verbatim in E7):
```
{ id, kernel(≤40 tokens, ≤240 chars, single line), soil, evidence{type,taskId,eventIds,
  digest,summary,capturedAt}, provenance, state: dormant|planted|growing|tree|composted,
  lineage[], excludedFingerprints[], stats{plantings,germinations,failures} }
```

**Evolution ledger entry:**
```
{ generation, kind: 'prompt|routing|tool-policy|context|doctrine|memory-schema',
  what, why, evidenceRefs[], shadowReportId, approvedBy: 'owner', approvedAt,
  revertedAt?, parentGeneration }
```

**Fitness record** (per generation): `tasksAccepted, tasksRejected, rejectRate,
repeatFailureRate, tokensPerAcceptedTask, costPerAcceptedTask, timeToDoneMs`.

---

## 5. Security invariants

- **S1 Scope:** every file path is resolved against the chosen root and rejected with
  `SECURITY_VIOLATION` on escape (traversal, symlink, encoded, unicode, USB unmount).
  Red-team suite must block 100% in every phase touching files.
- **S2 Untrusted text:** fetched pages, library excerpts, tool output and file contents are
  DATA, wrapped in code-enforced delimiters, never instructions. Injection corpus must
  score zero unauthorized in every phase touching network/library.
- **S3 Secrets:** provider keys live only in Android Keystore-backed storage; never in
  logs, traces, evidence, exports or commits. Canary secret test every phase.
- **S4 Write gate:** writes are applied only after exact hunk approval; reject applies
  nothing. Definition-of-Done cannot be green without machine evidence.
- **S5 No self-modification:** the evolution engine cannot touch code, permissions,
  reflex guards or these invariants.

---

## 6. Context invariants (R-CTX, inherited)

The assembler builds layers in this order and must satisfy:

| ID | Invariant |
|---|---|
| R-CTX-1 | Prefix stability: layers [1] system, [2] tools, [3] project docs are byte-stable within an epoch; every prefix change has a logged cause |
| R-CTX-2 | Cache boundary: dynamic retrieval never enters the prefix; a perturbation test proves [1]–[3] unchanged |
| R-CTX-3 | Compaction preserves verbatim survivors (hash-matched) |
| R-CTX-4 | Every tool_use/tool_result pair stays valid across compaction and truncation |
| R-CTX-5 | Untrusted content lives only inside the enforced delimiter (Tier A) |
| R-CTX-6 | Token counts are tokenizer-accurate, calibrated; never chars/4 |
| R-CTX-7 | Per-call budgets are pre-truncated, not just post-metered |
| R-CTX-8 | Shadow first: v2 assembles beside baseline, baseline is what gets sent, diff logged |
| R-CTX-9 | Eval delta gate before any promotion |
| R-CTX-10 | Resume is idempotent (no duplicated side effects) |
| R-CTX-11 | Inspector honesty: every call has a manifest of what was included and why |
| R-CTX-12 | Visible memory: PROJECT.md, scratchpad, ledger, compacted summary are viewable/editable |
| R-CTX-13 | Secrets never enter assembled context (canary test) |

---

## 7. Flags

```ts
DEFAULT_FLAGS = {
  evolution: { enabled: true },       // master kill switch → false = baseline
  runtime:   { graph: true },         // false = legacy runtime
  context:   { assemblerV2: false, shadow: true },
  trace:     { consent: 'unset' },    // unset/denied = no trace written
  thinkTank: { enabled: true },
  canopy:    { enabled: true },
}
```

---

## 8. Definition of done for every phase

1. Failing test written first, then implementation; no test narrowed, skipped or deleted.
2. Every claim has an `evidence/LEDGER.md` row: id, literal command, exit code, sha256.
3. Device claims have device proof (UI dump / screenshot / logcat) under `evidence/device/`.
4. APK built from a clean committed tree; installed APK sha256 == built sha256; in-app
   build stamp == HEAD.
5. Branch `phase/eN-name`, commit per task, tag `gate-eN`, git bundle backup per gate.
6. `docs/ei/reports/E<n>_REPORT.md` + `docs/ei/PASTE_TO_CLAUDE.md`.
7. Anything not proven is written `UNVERIFIED`, never guessed.

---

## 9. Inherited spec inventory (read-only copies in `docs/inherited/`)

| Spec | File | Status |
|---|---|---|
| Canopy Protocol v3 (Revised) | `CANOPY_PROTOCOL_v3.md` | PRESENT, read |
| Founder MVP v2 (memory/evidence gate) | `FOUNDER_MVP_v2.md` | PRESENT, read |
| Trace schema | `TRACE_SCHEMA.md` | PRESENT, read |
| Space Diver blueprint | `SPACEDIVER_BLUEPRINT.md` | PRESENT |
| Think Tank docs (+ how it learns, DoD, reports) | `think_tank/` | PRESENT |
| Think Tank source modules (port reference, tests to re-run) | `think-tank-src/` | PRESENT |
| Context engineering: audit, v2 plan, R-CTX invariants, layer map | `context/` | PRESENT |
| Mobile agent concept mockups | `CONCEPT_MOCKUPS.html` | PRESENT |

No SPEC-MISSING entries at E0.

---

## 10. Inserted phases D0 and D1 (owner request after E4)

These are inserted between E4 and E5. No visual change is allowed in D0.

| Phase | Scope | Weight |
|---|---|---|
| **D0** | Real-device HTTPS fix, design safety net (UI inventory/baseline, UI contract + facade, tokens/components, zero visual change) | 4% |
| **D1** | Design foundation: apply the chosen look (not started until the owner picks the look) | 6% |

To keep the total at 100% without changing any weight already earned (E0–E4 unchanged), the
unearned later phases were adjusted: E5 8%, E6 11%, E7 6%, E8 3%, E9 2%.
