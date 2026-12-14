# ei — Handoff

Updated: 2026-12-15. Read this first when resuming; then `PROGRESS.md`, `DECISIONS.md`,
`BLUEPRINT.md`, `STANDING_RULES.md`.

## State

- Gates passed with evidence: `gate-e0`, `gate-e1`, `gate-e2`, `gate-e2b`, `gate-e1b`,
  `gate-e3a`, `gate-e3b`.
- PROGRESS total: 52% (E2 holds 11 of 12 points for the USB hardware proof; E1 holds 17 of 18
  until a real provider key validates a real endpoint).
- Gate APK at E3a: `artifacts/ei-twin-435fb178e9f8.apk`,
  sha256 `73bd78390d49463d26444f088ea54484b44036fc94b42b24c6305715eb6ff104`,
  built from `435fb178e9f8eae28eda563e3da256312357d05b`.
- Tests: 275 passed, 2 skipped (the skip is `tests/snapshot-file.test.ts`, needs `EI_SNAPSHOT`),
  across 20 files. Typecheck clean.
- Branch: `phase/e3-brain`.

## Done in E3

Task 0 (release hygiene):
- Cleartext moved to `android/app/src/debug/res/xml/network_security_config.xml`; the shipping
  config permits none. `webContentsDebuggingEnabled` removed from `capacitor.config.json` so
  Capacitor derives it from "is this APK debuggable".
- `tests/release-gates.test.ts` (static) and `scripts/checks/release-apk-audit.sh` (builds the
  release APK and audits debuggable/cleartext/logging/hooks). `docs/ei/RELEASE_GATES.md` has a
  native-gates table.
- `scripts/recon.sh` for phase-start state.

E3a (memory, recording only):
- `src/brain/types.ts`, `store.ts` (append-only event log, derived view, migrations, consent,
  forget cascade), `gate.ts` (G1–G6 + `mayPromote`), `retrieve.ts` (BM25, filters, stemming,
  title weighting, relative cut-off), `graph.ts`, `dna.ts`, `snapshot.ts` (hash chain),
  `hash.ts` (sync sha256), `instance.ts` (singleton + stored consent), `debug.ts` (`__eiBrain`).
- `src/agent/dod.ts`: `gateFinalMessage` wires the gate into the Definition of Done.
- `src/ui/brain.ts` + Settings → Brain (counts, list, record view with provenance, delete with
  confirm, export/import, refresh). `src/ui/shell.ts` home note now says memory is here.
- Measurement: `src/brain/seed.ts` (26 real records + 18 tune cases), `src/brain/holdout.ts`
  (10 sealed cases, sha256 `c555994f35409364e9b430fb62ebe57396410cde6df4ba04f3fc12d2a4963edf`),
  `src/brain/eval.ts`, `tests/brain-eval.test.ts`.
- `tests/snapshot-file.test.ts` verifies a snapshot pulled off the device.

E3b (shadow assembler):
- `docs/ei/CONTEXT_SPEC.md` (SPEC-MISSING flagged, minimal C1–C10 + budgets for owner approval).
- `src/context/{budget,assembler,flags,legacy,shadow,runtime}.ts`; one hook at the top of
  `AgentRun.start()`; new trace type `context.shadow`.
- `tests/context-shadow.test.ts`: 30-turn proof, invariants, kill switch, fail-open.

## Next task

E4 (library/VOTS) is **not started and must not start** without the owner's GO. If resumed instead
with a provider key or a USB drive, close those two carry-forward proofs first and record them as
ledger rows, then update PROGRESS credit (E1 17→18, E2 11→12).

## Open owner asks (one batched message)

1. **Confirm the context spec.** `docs/ei/CONTEXT_SPEC.md` is SPEC-MISSING: the R-CTX invariants
   are named but never defined in the inherited docs, so I defined C1–C10 and the budget numbers
   (D-027). Please confirm or amend before context.v2 can ever be switched on.
2. **A GO decision, later:** turning memory injection or `context.v2` on in real prompts. Both are
   built and proven in shadow; neither is on.
3. If you want the last two E1/E2 points: type one real provider key in Settings → Providers and
   tap Validate (report the verdict text only), and do one USB drive round trip.

## Device state

- Pixel 8a `43161JEKB05998`. The wired transport drops and returns with the cable; the wireless
  transport (`adb-43161JEKB05998-gdQbKt._adb-tls-connect._tcp`) is stable — use
  `EI_DEVICE=$W` for every device script.
- Installed twin build: head `435fb178`, sha matches the artifact above.
- Brain on the phone currently holds the two demo records `dec-0001` / `fail-0002` from the device
  proof, consent `granted`, and snapshots under `ei-home/brain/`.
- The app is left with **no providers configured** and no test key on the phone.
- Root is `/Documents` (internal), acknowledged as a broad root.

## Gotchas worth knowing

- `scripts/android-build.sh` refuses a dirty tree; build after committing, not before.
- `scripts/device-check.sh` picks a wired device first; pass `EI_DEVICE=$W` to force wireless.
- The fake provider server plus `adb reverse tcp:8787 tcp:8787` is only needed for provider checks.
- `tests/brain-eval.test.ts` runs the sealed hold-out on every `npm test`; it was never edited.
