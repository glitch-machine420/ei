# UI ports spec (V5c) — look-independent

Contracts between the (future) UI and ei's capability stores. Fixes the old
audit finding that stores have no subscribe/notify: every port below exposes
`subscribe(listener): unsubscribe` and emits on every committed change.
No visual decisions; view-models are data shapes only.

## Common contract

```ts
interface Port<TState, TIntent> {
  getState(): TState;                       // immutable snapshot
  subscribe(fn: (state: TState) => void): () => void;
  dispatch(intent: TIntent): void | Promise<void>;
}
```

- State snapshots are immutable (new object per commit; structural sharing
  optional). Listeners fire synchronously after commit, never during.
- Intents are serialisable data (no callbacks/DOM refs in payloads).
- Errors surface as state (`error` field with calm classified message),
  not thrown across the port boundary except programmer errors.
- All ports are implementation-hidden behind interfaces; UI features
  (FEATURE_REGISTRY_SPEC) depend only on ports.

## Ports by capability

### ProvidersPort
- State: records[] (sanitised provider records, never keys), activeId,
  per-provider validation {state, checkedAt, message}, model cache with
  age, key presence {saved, last4} per keyRef, budget {dayTokens, dayCap,
  taskCap} (from budget governor), catalogue tier/source annotations.
- Intents: addProvider(draft), updateProvider(id, patch), removeProvider,
  saveKey(id, keyRef), deleteKey(id), validate(id), fetchModels(id),
  setActive(id), setDefaultModel(id, modelId), setCaps(dayCap, taskCap),
  setLocalCleartext(id, enabled) [V6-gated].
- Events: recordsChanged, validationChanged(id), budgetChanged.

### WorkspacePort (files)
- State: root {selected, name, kind, writable}, path, entries[], busy/
  progress for copies, trash entries, error.
- Intents: pickRoot, forgetRoot, openPath, copy, move, trash, restore,
  purge, mkdir, rename, writeText (agent-flush path shares writeText).
- Events: rootChanged, entriesChanged, progressChanged, trashChanged.

### LibraryPort
- State: items[] (with fetchStatus/error/title/excerpt), folders[],
  counts, selected scope, search identity set.
- Intents: addUrl, addText, refetch, remove, createFolder, moveToFolder,
  setFolderTake, search(input) → results+ citations in state.
- Events: itemsChanged, foldersChanged.

### MemoryPort (Brain)
- State: counts, records (paged), DNA, snapshots, consent, injection
  {enabled:false pinned until owner GO — state reports honesty}.
- Intents: setConsent, deleteRecord, exportRecords, restoreSnapshot,
  purgeAll. (No intent enables injection; that is a release-config change,
  not a UI dispatch.)
- Events: recordsChanged, consentChanged.

### AgentRunsPort
- State: runs[] summaries + active run state (phase, statusLine, plan,
  writes with gate status, toolResults, usage {tokens, estimated},
  budget verdict), traces enabled.
- Intents: startRun({task, mode, providerId, model}), approvePlan,
  rejectPlan, approveWrite(id), rejectWrite(id), cancelRun,
  answerQuestion(runId, text) [planned].
- Events: runStarted, runPhaseChanged, runCompleted, writeApplied
  (activity feed consumes this + budget events).

### ActivityPort (feed + risk tiers)
- State: entries[] {id, at, kind, summary, riskTier, undoable, undone},
  tier policy {tier → approval behaviour} (published, owner-settable).
- Intents: undo(entryId) (where reversible), setTierPolicy.
- Events: entryAppended, entryUndone. Consumes AgentRuns/Workspace/Budget
  events; stores nothing the other ports own.

### BudgetPort
- State: dayTokens, dayCap, taskCap, taskTokens, verdict.
- Intents: setCaps (settings path only), beginTask (internal, run start).
- Events: budgetChanged, budgetExhausted. (Governor in providers/budget.ts
  is the current nucleus; native counters are the persistence of record.)

### EvolutionPort (later; interface now, honest empty state)
- State: {status:'not-built'} until E6; intents none. Exists so the
  registry/navigation can placeholder honestly without fake capability.

## Subscription hygiene

- UI layers subscribe in mount, unsubscribe on unmount (lint-checked where
  feasible); ports never retain dead listeners (weak refs not required —
  explicit unsubscribe contract + tests).
- High-frequency events (streaming tokens) go through AgentRunsPort
  throttled snapshots (phase/statusLine), never per-token store writes.

## Migration note

Current stores (provider store, library runtime, brain store, traces) are
imperative singletons. Ports wrap them behind the contract above; wrapping
is mechanical and happens per-feature during the new-UI build, with the
existing test suites as the behaviour oracle. No store gains a second
source of truth: the port state IS the store snapshot.
