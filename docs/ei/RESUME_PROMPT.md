# Resume prompt — ei Wave 0 (written 2026-12-16, W0 resume run)

You are continuing "ei" in /home/prp/Downloads/ei on branch
`feature/ei-redesign`. Read FIRST: `docs/ei/HANDOFF.md`,
`docs/ei/UNIFIED_AUDIT.md` (roadmap — Wave 0 items 0.1–0.8 with file:line
targets), `docs/ei/PROGRESS.md` (RD + W0 sections), `docs/ei/DECISIONS.md`,
`docs/ei/STANDING_RULES.md`. Obey standing rules: tests first, evidence
file + LEDGER row per task (ids W0-NNN, continue from W0-004), explicit
`git add` paths only (never -A), commit per item, push branch, zero paid
model calls, no serial/IP in new evidence.

State at handoff: tests 415/415, typecheck clean, tree clean and pushed.
Done in Wave 0: 0.4a ask-mode plan gate (ask answers immediately; see
`src/agent/modes.ts`, `src/agent/runloop.ts`, test in `tests/agent.test.ts`).

Next, in order (each: failing test first, then implement, run full suite,
evidence + ledger, commit, push):
- 0.2 Call `gateFinalMessage` in the run path; flag UNVERIFIED sentences in
  the assistant rendering; dead library citations get a warning chip.
- 0.3 Trace consent UI + durable JSONL trace sink in ei-home (mirror brain
  snapshot pattern); `spark.ts` hardcoded consent `'unset'` reads the flag;
  record retrievedIds co-occurrence.
- 0.4b/c Restored sessions render read-only with a re-run button (no silent
  no-op approve/reject); "approve all remaining" on the write-gate list.
- 0.5 Two-step provider setup: infer kind from key prefix, drop name/base
  URL from the default form.
- 0.6 Streaming render: `onDelta` through the provider into the Spark UI.
- 0.8 Flow micro-fixes (library card tap opens detail — Retry reachable;
  select-all; folder-chip ask; one-tap ei-home creation on broad-root).
- 0.7 Prune/truth: DEFAULT_FLAGS honesty, catalogue decision, BM25 merge.

HARD GATE: 0.1 (memory injection / context.v2 live) needs an explicit
owner GO recorded in DECISIONS.md. Do not enable it, and do not retire the
n≥30 gate, without that GO. Ask once, batched, in HANDOFF open owner asks.

Out of scope until Wave 0 lands: Wave 1 loop primitive (1.1) and beyond.
After every task: update HANDOFF.md. On low context: finish cleanly, write
HANDOFF + this prompt, stop with "STOPPED: CONTEXT".
