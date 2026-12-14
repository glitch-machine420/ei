# ei — digest for review (E1)

**Phase E1 (agent core) — gate PASS.** Branch `phase/e1-agent-core`, gate build `fc4c80d`,
tag `gate-e1`.

Built: provider interface + deterministic offline mock + request builders for OpenAI,
Anthropic, Gemini, OpenRouter; run loop with graph runtime and legacy fallback
(`runtime.graph=false`); Ask/Debug/Build policies; plan card with its own decision state;
exact hunk-diff write gate (apply only what was shown, drift detection, reject writes
nothing, scope check before proposal); Definition-of-Done computed only from evidence;
deterministic T0–T3 effort tiers; versioned session persistence; record-only, consent-gated
trace recorder with deep redaction and `trainable:false`; interactive spark screen.

Proven on the Pixel 8a via CDP-driven taps and screenshots:
- approve flow → file applied, all three checklist items `pass`, status "done — every
  checklist item has evidence" (E1-016, e1-3/e1-4).
- reject flow → workspace unchanged, plan remains `plan approved`, write `fail`, verify
  `unverified`, status "change rejected — the workspace is unchanged" (e1-5/e1-6).
- built APK sha256 == pulled installed APK; on-device stamp == HEAD; 35/35 tests.

UNVERIFIED: live provider calls and model lists (no key, zero paid calls); Keystore key
storage not built; Debug-mode tool set not yet separate from Build.

Next: E2 workspace — one root folder (internal or USB via SAF), scoped file layer, file
manager with trash/move/copy and progress/cancel, `ei-home/`, traversal red-team.
