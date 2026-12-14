# E3a — memory (brain v1) report

Branch `phase/e3-brain`. Gate tag `gate-e3a`. Ledger ids `E3-001…E3-0NN`.
Nothing in this phase injects memory into a real prompt: recording and measuring only.

## What exists now

| Task | What was built | Evidence |
|---|---|---|
| T1 spec | `docs/ei/BRAIN_SPEC.md`: record envelope, append-only and supersede rules, provenance rule, redaction, consent, cap, fail-open | `E3-003`, `BRAIN_SPEC.md` |
| T2 harness first | `src/brain/seed.ts` (26 real records), `src/brain/holdout.ts` sealed, `src/brain/eval.ts`; metrics + thresholds written before the run | `E3-006` (hold-out hash), `tests/brain-eval.test.ts` |
| T3 stores | `src/brain/store.ts`: event log, derived view, migrations, consent gate, forget cascade listeners | `tests/brain-store.test.ts` |
| T4 graph | `src/brain/graph.ts`: 7 entity kinds, 5 relations, cycle-safe traversal, node/edge caps | `tests/brain-graph-dna.test.ts` |
| T5 DNA | `src/brain/dna.ts`: six sections, per-line source ids, deterministic, staleness, forget cascade | same |
| T6 evidence gate | `src/brain/gate.ts` (G1–G6), wired into promotion (`mayPromote`) and into the DoD (`gateFinalMessage`) | `tests/brain-gate.test.ts`, `tests/brain-dod.test.ts` |
| T7 retrieval | `src/brain/retrieve.ts`: BM25, structured filters, light stemming, title weighting, relative score cut-off, why-string, fail-open | `tests/brain-retrieval.test.ts` |
| T8 inspector | Settings → Brain: consent toggle, counts, list, record view with provenance, delete with confirmation, export/import | `E3-009`, `E3-011`, `E3-012` + `evidence/device/e3a-brain-inspector.png` |
| T9 snapshot | `src/brain/snapshot.ts`: hash-chained JSONL, quarantine of a bad segment, import via the scoped workspace layer | `E3-010` (device file verified off-device), `tests/brain-snapshot.test.ts` |
| T10 red team | 47 cases across poison, secrets/PII, path scope, claim rewriting, snapshot forgery | `tests/brain-redteam.test.ts` |

## Measurement

Corpus: 26 records drawn from this project's real decisions (D-001…D-021) and real defects
(logcat key leak, static providers chip, dropped `adb reverse`, whole-Documents root, stale copy
cancel flag, release cleartext, pinned WebView debugging). 18 tune cases, 10 sealed hold-out cases.

Thresholds, written before the first run: recall@3 ≥ 0.85, precision@3 ≥ 0.30,
wrong-injection ≤ 0.15, tokens/turn ≤ 600.

| run | recall@3 | precision@3 | wrong-injection | tokens/turn | misses |
|---|---|---|---|---|---|
| baseline (no memory) | 0.000 | 0.000 | 0.000 | 0 | all |
| tune, after tuning | **1.000** | **0.759** | **0.111** | **83** | none |
| sealed hold-out | **0.900** | **0.633** | **0.000** | **94** | h08 |

Hold-out miss: `h08` — "what stops a key from being committed?" expected `keys-never-in-files`
and `keystore-keys`; the retriever returned other key/security records. Not tuned away: the
hold-out file was not edited after sealing (`sha256 c555994f…3edf`, `E3-006`).

### Measurement corrections, stated rather than hidden

1. **First metric set was mis-specified.** With one expected record per case and a 3-hit window,
   precision@3 cannot exceed 1/3, and "wrong injection" counted every extra hit. The first run
   reported precision 0.361 / any-extra 1.000. Corrected: precision@3 threshold 0.30, and
   wrong-injection now means "a record the case marks `forbid`". The stricter `anyExtraRate`
   is still reported (0.444 tune, 0.600 hold-out) so both readings exist.
2. **The hold-out was executed more than once.** The harness test runs it on every `npm test`, so
   it ran several times during development rather than exactly once. The file was never edited
   and no tuning was done against it, but "once" is the protocol and this is a deviation.
3. **Tuning that was done on the tune set:** light stemming (`deleted`/`deleting`), title
   weighting, and a relative score cut-off that drops weak third hits. Recall went 0.944 → 1.000
   and wrong-injection 0.556 → 0.111 on the tune set only.

## Device proof (twin build `435fb178`, installed sha recorded)

`E3-009` / `E3-011`: consent `unset → granted`; two records proposed and confirmed
(`dec-0001`, `fail-0002`); counts `active 2 · proposed 0 · deleted 0 · log 4`; DNA `1` line;
record view shows `traces: tr-device-1 / evidence: test:provider-logs`; export wrote
`ei-home/brain/snapshot-….jsonl` (4 events); import read it back (4 events); delete of `dec-0001`
left `active 1 · deleted 1 · log 5`; no key-shaped text and no canary on screen.

`E3-010`: the snapshot pulled from `/sdcard/Documents/ei-home/brain/` verifies its hash chain with
the real importer (2 tests green) and contains no key-shaped text.

Screenshot: `evidence/device/e3a-brain-inspector.png` (`f002430e…f1a7`), ei foreground, two
records, no secret.

## Release hygiene (task 0 of this run)

Two gates existed only on paper and were fixed: the loopback cleartext exception applied to
release builds, and WebView debugging was pinned on for every variant. Cleartext now lives only in
`android/app/src/debug/res/xml/`, WebView debugging derives from whether the APK is debuggable, and
`tests/release-gates.test.ts` plus `scripts/checks/release-apk-audit.sh` enforce both against the
built release APK (`E3-004`: not debuggable, logging off, no cleartext, all three hooks absent).

## UNVERIFIED / carry-forward

- Real `count_tokens` calibration — needs a provider key; the assembler uses a conservative
  estimate (`ceil(chars/4)`).
- Memory injection in real prompts — deliberately off (D-025); it is E3b's shadow work.
- USB drive on hardware — no volume attached (`E3-003`: only `private`, `emulated;0`).
- A real provider key — none saved (`E3-002`: `providers: []`, `providers: none`), so live model
  lists stay unproven.

## Process notes

- `E3-001` is a botched recon command (nested quoting ate the tag list); it is left in the ledger
  as-is and `E3-003` is the valid recon.
- The screenshot at `evidence/device/e3a-brain-inspector.png` was re-taken after the first capture
  grabbed an unrelated app in the foreground; the discarded frame was not used or referenced.
