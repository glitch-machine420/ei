# ei — Handoff

Updated: 2026-12-15. Read this first when resuming; then `PROGRESS.md`, `DECISIONS.md`,
`BLUEPRINT.md`, `STANDING_RULES.md`.

## State

- Gates passed with evidence: `gate-e0`, `gate-e1`, `gate-e2`, `gate-e2b`, `gate-e1b`,
  `gate-e3a`, `gate-e3b`, `gate-e4a`, `gate-e4b`.
- PROGRESS total: **61%** (E2 holds 11/12 for USB hardware; E1 holds 17/18 for a real provider
  key; E4 holds 9/10 for one UNVERIFIED live device fetch / real browser share).
- Apk at E4b: `artifacts/ei-twin-5101aa55fd0d.apk`, sha256
  `f29a50d842e1d1626cc5c2f9d8e430e17d9ad584f62485a1e7461ccf5ed9669a`, built from
  `5101aa55fd0d601cd941ea3689b3187aac6e1a5b`, installed APK pulled and sha-compared.
- Tests: **360 passed, 0 skipped, 24 files**; typecheck clean. `holdout/` is excluded from
  `npm test` and only runs through `scripts/holdout.sh` and `scripts/library-measure.sh`.
- Branch: `phase/e4-library` (continues from `gate-e3b`; Task 0 commit `cb7ec02`).
- Bundles: `artifacts/ei-gate-e4a.bundle`, `artifacts/ei-gate-e4b.bundle`.

## Done in E4

Task 0 (`cb7ec02`): hold-out protocol (`scripts/holdout.sh`, consumed markers, E3 hold-out
labelled contaminated n=10), unskipped two snapshot tests, R-CTX reconciliation in
`CONTEXT_SPEC.md` (D-027), injection criteria in `BRAIN_SPEC.md` §9 (D-030), threshold
provenance (D-029), future set `src/brain/future.ts`.

E4a (`f9cfc36`): `docs/ei/LIBRARY_SPEC.md` (VOTS redesign notes SPEC-MISSING; minimal spec),
library store with canonical dedupe, credential redaction, folders, migrations, tiers,
metadata-only; translucent `ShareActivity` SEND receiver and share sheet (saved immediately,
Done/Undo, ~3 s auto-close + 3 s Undo bar then return to source); native-only fetch pipeline
(`EiFetch` one-hop SSRF guard + JS redirects/content-type/2 MB cap + WorkManager retry);
Library page with folder chips, date groups, letter tiles, takes, tiers, status dots,
swipe/long-press, composer + clipboard shortcut; hash-chained snapshot in `ei-home/library`
with tamper quarantine fail-open; 36 library red-team cases; device proof and portrait/landscape
screenshots.

E4b (`662474b`, then `5101aa55`): `LibraryIndex` BM25 (title/excerpt/take, folder filter,
incremental update, fail-open); `library_search` read-only tool with separate `owner_stance`,
untrusted wrapping by default, 400-token cap; provider-declared tool hook in `AgentRun`;
`@Folder` mention scoping, Attach from Library picker, Ask agent with these; library citation
gate in `gateFinalMessage` and citation chips opening item detail; local fake web server fixture
(12 docs, tune n=18, sealed v2 n=10, 28 labelled queries) with pre-registered thresholds
(recall@3 ≥ 0.85, precision@3 ≥ 0.25, takeLeaks 0, tokens ≤ 400): tune n=18 recall@3 1.000 /
precision@3 0.333, sealed v2 n=10 recall@3 1.000 / precision@3 0.333; 20 injection payloads
plus mock-harness turns; future set n=10 recall@3 1.000 / precision@3 0.950 / wrong 0.000 /
tokens/turn 100.

### Declared deviations / corrections

- Sealed v1 (`src/library/sealed-data.json`, sha `6a58a5f7…bf61`) was consumed in `E4-017` by a
  harness folder-context bug before any query was evaluated; it was never edited or re-run.
  Fresh sealed v2 (`src/library/sealed2-data.json`, sha `b7c54fc3…f0fe`) ran exactly once (`E4-019`).
- E4a fixes: settings notice hidden; snapshot filenames sorted lexicographically; remote favicon
  `<img>` would have bypassed native-only fetch (letter tiles now); device check selector bug.
- The E3 hold-out remains CONTAMINATED: used as repeated feedback, n=10, never a generalisation
  estimate.

## Next task

**E5 (build & preview) must not start without the owner's GO.** If resumed with a provider key or
a USB drive, close those carry-forward proofs first and update PROGRESS credit (E1 17→18,
E2 11→12).

## Open owner asks (one batched message)

1. **Confirm the Library minimal spec** (`docs/ei/LIBRARY_SPEC.md`): the VOTS redesign notes were
   missing from `docs/inherited/`; confirm or amend the minimal E4a/E4b version.
2. **Confirm the context spec** (`docs/ei/CONTEXT_SPEC.md`): real R-CTX definitions found in the
   reference repo made authoritative (D-027); confirm before context.v2 or injection is ever on.
3. **A GO decision, later:** turning memory injection or `context.v2` on in real prompts. Both
   stay OFF; future set n=10 is below the n≥30 injection criteria.
4. **Optional missing proofs:** type one real provider key in Settings → Providers and tap
   Validate (report verdict text only), do one USB drive round trip, and do ONE real browser
   share into ei (share a page from Chrome to see the sheet); live public-page fetch on the twin
   currently fails OS TLS trust (recorded).
5. **Sealed v1** was consumed by a harness bug before evaluating queries; acknowledge the
   declared use of a fresh sealed v2 for the retrieval measurement.

## Device state

- Pixel 8a `43161JEKB05998`; wired transport flaps, use wireless
  `W=adb-43161JEKB05998-gdQbKt._adb-tls-connect._tcp` and `EI_DEVICE=$W`.
- Installed twin: head `5101aa5`, sha matches `artifacts/ei-twin-5101aa55fd0d.apk`.
- Library on the phone holds test items from the device proofs (including `lib-0001` /
  `lib-0002`, folder `Reading`), snapshots under `/sdcard/Documents/ei-home/library/`.
- Brain holds earlier demo records, consent granted, snapshots under `ei-home/brain/`.
- No providers configured, no test key on the phone, zero paid calls.

## Gotchas worth knowing

- `scripts/android-build.sh` refuses a dirty tree; build after committing.
- `scripts/device-check.sh` picks wired first; pass `EI_DEVICE=$W`.
- Identity test fails if any `src/**` file contains the reference repo's name or product name
  (case-insensitive); docs are fine.
- `holdout/` is excluded from `npm test`; sealed sets run only through `scripts/holdout.sh` and
  `scripts/library-measure.sh`, which write consumed markers before running.
