# E1 — Agent core · Gate Report

**Date:** 2026-12-14
**Branch:** `phase/e1-agent-core`
**Gate build commit:** `fc4c80d039e474202b37ea8dc5635f460ec3c9ec`
**Gate tag:** `gate-e1`
**Result:** PASS on the gate criteria. Two scope deviations recorded (real provider
adapters and Keystore key storage are not built yet). No hard limit crossed.

---

## 1. What was built

| Requirement | Delivered |
|---|---|
| Provider layer + mock harness | `ProviderAdapter` (validateKey, listModels, capabilities, respond), deterministic `MockProvider`, offline request builders + auth headers for OpenAI / Anthropic / Gemini / OpenRouter |
| Run loop | `AgentRun`: plan → owner approval → proposed writes → per-hunk approval → machine verification → checklist |
| Graph runtime + legacy fallback + kill switch | `selectRuntime(flags)`; legacy skips the plan card but keeps the identical write gate; `runtime.graph=false` |
| Modes | `ask` (no writes, no checklist), `debug` (confirmed writes), `build` (full, still gated) |
| Plan card | title, rationale, steps, approve / reject; plan decision state independent of write decisions |
| Write gate | exact hunk diff (LCS-based), apply only what was shown, drift detection, reject writes nothing, path scope before proposal |
| Approve / reject | recorded as evidence events and trace events |
| Definition-of-Done | computed from evidence events + one machine check; cannot be green without both; rejected change shows `fail` |
| Adaptive effort | deterministic T0–T3 selection from task + mode, monotonic step budgets |
| Session persistence | versioned envelope in storage; restore is display-only (no replay of approvals) |
| Trace recorder | record-only, consent-gated, deep redaction, `trainable:false` always |
| UI | spark screen: mode selector, composer, status line, plan card, diff view, checklist, honest provider/workspace/trace chips |

## 2. Tests

35 tests, 0 failures (E1-013). Includes:
- diff round-trip, new-file, hunk drift refusal
- write gate approve/reject/traversal/drift
- path scope: `../x`, `a/../../x`, `/etc/passwd`, `a\..\b`, NUL, `.`
- DoD: never green from intent, unproven verify, rejected write is `fail`
- run loop: build happy path, reject path, ask mode, legacy runtime, blocked path escape
- traces: no consent → nothing written; secrets/email redacted; `trainable:false`
- session round-trip
- provider request shapes per vendor; mock reports `stt:false`
- effort tier selection and monotonic budgets

## 3. Evidence ledger (E1)

| id | What it proves | Exit |
|---|---|---|
| E1-001 | typecheck — FAILED (workspace type mismatch) | 2 |
| E1-002 | typecheck green | 0 |
| E1-003 | tests — 3 FAILED (early traversal, status overwrite, ask-mode assumption) | 1 |
| E1-004 | tests — 1 FAILED (ask status overwritten by checklist) | 1 |
| E1-005 | tests 33/33 green | 0 |
| E1-006 | web build | 0 |
| E1-007 | Android build (first E1 APK) | 0 |
| E1-008 | install + launch on device | 0 |
| E1-009 | device drive — FAILED (CDP screenshot timeout) | 1 |
| E1-010 | device drive green with adb screencap; approve + reject proven | 0 |
| E1-011 | tests 33/33 after plan-status fix | 0 |
| E1-012 | web build after fix | 0 |
| E1-013 | tests 35/35 with effort tiers | 0 |
| E1-014 | **gate build** at `fc4c80d` | 0 |
| E1-015 | **gate install**: sha match, launch, splash, DOM stamp | 0 |
| E1-016 | **gate drive**: approve → green checklist; reject → failed item, nothing applied | 0 |

## 4. Device proof

- `evidence/device/e1-1-plan.png` — plan card awaiting approval, checklist all pending/unverified.
- `evidence/device/e1-2-write-gate.png` — new-file hunk diff with approve/reject.
- `evidence/device/e1-3-approved.txt` — `done — every checklist item has evidence`, all three
  checks `pass`, machine check names `hello.txt`.
- `evidence/device/e1-4-approved.png` — same state, screenshot.
- `evidence/device/e1-5-rejected.txt` — status `change rejected — the workspace is unchanged`,
  plan chip `plan approved`, write `fail`, verify `unverified`.
- `evidence/device/e1-6-rejected.png` — same state, screenshot.
- `evidence/device/gate-e1-dom.txt` — build stamp equals HEAD `fc4c80d`, package `.test`.
- Built sha256 `84982523b32fad8378e27e26aecbcccdd4ebaa627b3f92aab07f7624f47c89f7` equals the
  pulled installed APK (E1-015).

## 5. UNVERIFIED

- **Real providers**: OpenAI/Anthropic/Gemini/OpenRouter are request *builders* only. No live
  call has been made (no key supplied; zero paid calls by default). Model listing, key
  validation against the live endpoint, capability detection and STT routing are UNVERIFIED
  until the owner supplies a key.
- **Keystore**: keys are not stored yet. No key input UI exists, so no key can leak — but the
  Keystore-backed store required by the mission is not built.
- **Debug-mode read-only enforcement**: the policy exists (`writes: 'confirmed'`), and the
  gate is exercised; a dedicated read-only tool set arrives with the tools in E2/E3.
- **Accessibility**: uiautomator still cannot read the WebView; device interaction proof uses
  CDP (now proven for clicks, typing and state reads).

## 6. Deviations

- Real provider adapters were deferred in favour of proving the gate end-to-end with the
  deterministic mock. This keeps the gate honest and the money rule intact, but it means the
  provider layer is narrower than the long-term requirement. Carried into E6/E9 planning.
- Session restore deliberately does not rebuild the in-memory workspace (which is E2 work).
  A restored session is shown read-only; approvals are not replayable against new state, which
  is the safe behaviour until the file layer is real.

## 7. Risks carried into E2

1. **Workspace is in-memory.** The scope checker is real, but it has never faced a symlink,
   a case-insensitive filesystem or a USB unmount. E2 must extend red-team coverage to those.
2. **Trace consent is unset**, so no device trace exists; only unit tests prove redaction.
   A consent flow is needed before evolution can shadow-test real traces (E3/E6).
3. **CDP drive is the only interaction proof.** Keep it working; it is now the fastest way to
   prove any UI flow without accessibility.
