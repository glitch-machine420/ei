# ei — digest (paste to reviewer)

**Where the build is.** E0, E1, E2, E2b, E1b, E3a and E3b gates passed with evidence; PROGRESS
says 52%. Tree clean at tag `gate-e3b`. Tests 275 passed, 2 skipped (the skipped file only runs
with a device snapshot), 20 files. Typecheck clean. Gate APK for this phase: built from clean tree
`435fb17`, sha256 `73bd7839…f104`, installed APK pulled and sha-compared, stamp == HEAD.

**Task 0 first — two release gates were only on paper.** `network_security_config.xml` allowed
http to loopback in *every* variant (not just the twin), and `webContentsDebuggingEnabled: true`
was pinned in `capacitor.config.json`, so a release WebView would have exposed devtools. Cleartext
now lives only in `android/app/src/debug/res/`, debugging derives from "is this APK debuggable",
and two checks enforce it: a static test, and `scripts/checks/release-apk-audit.sh`, which builds
the release APK and fails on debuggable, cleartext, pinned debugging, bridge logging or any hook.
Also confirmed: all five earlier tags exist, installed APK sha == gate build, no USB volume, no
provider key saved (`E3-003`, `E3-002`).

**E3a — memory (recording only).** Append-only event log (`propose/confirm/supersede/retract/
delete`) with a derived view, kind-prefixed ids, redaction through the trace recorder, a consent
gate, versioned schema that refuses a newer store, and fail-open on corruption. Deterministic
evidence gate (G1–G6) wired into promotion and into the Definition of Done, so an agent message
saying "tests pass" without a tool result is labelled UNVERIFIED. BM25 retrieval with filters,
`why` strings and a relative score cut-off. Derived world graph (7 entity kinds, 5 relations,
cycle-safe, capped). Deterministic Project DNA with per-line sources and staleness. Hash-chained
JSONL snapshots with tamper quarantine. Settings → Brain inspector, device-proven, screenshot free
of secrets. 47 red-team cases green.

**E3a measurement.** Corpus is ei's own history: 26 records from D-001…D-021 and real defects
(logcat key leak, static providers chip, dropped `adb reverse`, whole-Documents root, stale copy
cancel flag, release cleartext, pinned WebView debugging). Thresholds written before the run.
Tune: recall@3 1.000, precision@3 0.759, wrong-injection 0.111, 83 tokens/turn. Sealed hold-out
(sha256 `c555994f…3edf`, hashed before the run): recall@3 0.900, wrong-injection 0.000,
94 tokens/turn, one miss (`h08`). Baseline with no memory: zero. Two corrections are declared, not
hidden: the first metric set was mis-specified (precision@3 cannot exceed 1/3 with a single
expected record in a 3-hit window) and the hold-out ran on every `npm test` rather than exactly
once — the file was never edited.

**E3b — shadow assembler.** `CONTEXT_SPEC.md` is flagged **SPEC-MISSING**: the inherited docs name
R-CTX-1…13 but never define them, so a minimal C1–C10 set and the budget numbers are proposals
that need your confirmation (D-027). Seven sections, per-section budgets, deterministic truncation
(conversation → memory → DNA → workspace → plan), rules never truncated, untrusted text always
inside delimiters. 30 scripted turns with the flag off and on: legacy request bytes identical
30/30, no extra provider calls, zero invariant violations, 0.1 ms/turn overhead, shadow payload
logged redacted with diff stats. Killing the assembler leaves the legacy path running.

**Honest gaps.** (a) No real provider key has ever been used, so real model lists and real
`count_tokens` calibration stay UNVERIFIED; no paid call was made. (b) Memory injection and
context.v2 remain OFF in real prompts — both need your explicit GO. (c) USB drive round trip still
UNVERIFIED (no drive attached). (d) Ledger ids E1B-002/E1B-004 remain absent; nothing renumbered.
(e) `E3-001` is a botched recon command kept as-is; `E3-003` is the valid one.

**Next.** E4 is not started and should not start without your GO.
