# ei truth audit (U0 T1) — current build, source-verified 2026-12-15

Model/record: meta/muse-ember-1.1:free; ledger ids D0-NNN continue for closure,
U0-NNN for this program. All file:line refs are to HEAD at audit time
(02b9b29 code; docs-only commits after).

## F1–F10 re-verification

The old audit attachment was empty in the received brief (see
UX_AUDIT_OLD.md). Findings F1–F10 as texts are therefore **NOT PROVIDED /
UNVERIFIABLE** this run. The capability truth audit below (the F2 substance
the brief called out) was performed directly against source.

| # | Finding (old audit) | Still true? | Evidence |
|---|---|---|---|
| F1 | text not provided | UNVERIFIABLE | attachment empty |
| F2 | (capability reality) | see table below | source audit |
| F3 | text not provided | UNVERIFIABLE | attachment empty |
| F4 | text not provided | UNVERIFIABLE | attachment empty |
| F5 | text not provided | UNVERIFIABLE | attachment empty |
| F6 | text not provided | UNVERIFIABLE | attachment empty |
| F7 | text not provided | UNVERIFIABLE | attachment empty |
| F8 | text not provided | UNVERIFIABLE | attachment empty |
| F9 | text not provided | UNVERIFIABLE | attachment empty |
| F10 | text not provided | UNVERIFIABLE | attachment empty |

## Capability truth table (release build unless noted)

| Capability | Reality | Evidence |
|---|---|---|
| Agent run loop (plan → approve → write-gate → DoD → traces) | REAL mechanics | src/agent/runloop.ts; executed on device (E1/E4b proofs) |
| Provider brain behind chat/agent runs | **MOCK, always** | src/ui/spark.ts:275 `provider: new MockProvider()` — the only ProviderAdapter instantiation in src/; no EI_DEBUG gate on that line, so release builds also run mock |
| Real provider chat sending | **NOT IMPLEMENTED** | src/agent/providers/requests.ts builds shapes only ("No network here"); no HTTP sender exists; zero paid calls ever made |
| Provider settings: keys, validation, model lists | REAL | Keystore keys never returned to JS; models GET + classification (registry.ts, validate.ts); device-proven D0-010/R1 incl. OpenRouter /auth/key |
| Workspace / Files (scoped roots, copy/move/trash) | REAL | src/workspace/*; device-proven E2/E2b (USB hardware UNVERIFIED carry-forward) |
| Agent-run workspace (where run writes land) | **MOCK (in-memory)** | src/ui/spark.ts:21 `new MemoryWorkspace('/workspace')`; label on screen "workspace: in-memory (E2)" (spark.ts:187) |
| Library (share intake, native fetch, SSRF guard, BM25 search, citations) | REAL | src/library/*; device-proven E4a/E4b + D0-012 large-page proofs |
| Memory / Brain recording (records, DNA, snapshots, consent) | REAL recording | src/brain/*; device-proven E3a; consent-gated, redacted |
| Memory injection into prompts / context.v2 | **OFF by design** | src/context/flags.ts defaults {v2:false, shadow:false}; shadow measured byte-identical (E3b), v2 never sent without owner GO |
| Evolution engine (Think Tank, fitness, rollback) | **NOT BUILT** | E6 not started; Home text says so plainly (src/ui/shell.ts homeScreen note) |
| Build & preview sandbox (E5) | NOT BUILT | Build tab placeholder says so (shell.ts PLACEHOLDERS) |
| Debug seams (__eiProviders/__eiLibrary/__eiBrain) | TWIN ONLY | EI_DEBUG compile-time (src/core/debug.ts); release-hooks gate test fails if leaked or vanished |
| "mock" labelling | Honest in both builds | Spark chips read "provider: mock" / "workspace: in-memory (E2)" and note text (spark.ts:186-201) with no EI_DEBUG gate; header chip differs honestly: twin "mock" vs release "no model" (settings.ts:476) |

## Headline risks for the Design Program

1. **Chat runs are demo-grade in every build** (mock provider + memory
   workspace). Any new UI must not imply real provider/workspace behaviour
   until the real adapter + workspace wiring exists (D-041: mock must never
   appear in release or be presented as real — labelling today is honest, but
   the capability gap is total).
2. **Provider presets in UI are 4 + custom** (openai/anthropic/gemini/
   openrouter/custom, registry.ts:19-25) vs requirement #4 (all majors +
   guided custom). Validation is real; chat sending does not exist.
3. **Settings baseline defect**: design-baseline `settings.png` captured Home
   (sheet never opened) — new design must capture Settings/regression states
   via deterministic capture mode (D-041), not rely on that file.
4. **Baseline build was dirty** (`ba32d5a+dirty` = uncommitted token CSS,
   REMOTE_AND_STAMP.md) — baseline pixel references are indicative only.
5. **Injection/context.v2 remain OFF** — memory UX must present recording
   honestly ("recorded, not yet used") until owner GO.

*Correction (G1 item 5, 2026-12-15): the "Real provider chat sending" row
above predates V3. Real transport now exists (`src/agent/providers/real.ts`,
device-proven vs fake server, V-003); the old `requests.ts` builders moved
to `tests/fixtures/requests.ts`, and brain graph/eval/future/seed/holdout
moved from `src/brain/` to `tests/fixtures/brain/` (test-only modules).
