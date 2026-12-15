# E4b — Library brain bridge report

Branch `phase/e4-library` (continues E4a). Gate tag `gate-e4b`. Ledger ids `E4-016…E4-026`
(plus `E4-001…E4-015` for Task 0 and E4a).

## What exists now

| Task | What was built | Evidence |
|---|---|---|
| T1 BM25 | `src/library/bm25.ts`: BM25 over title, excerpt, owner take with folder filter; incremental `update()` counts added/updated/removed and leaves unchanged docs alone; fail-open on corrupt input; private and metadata-only items excluded from the model-facing index | `E4-023` |
| T2 tool | `src/library/tools.ts`: `library_search(query, folderId?, limit)` read-only in every mode; returns `id,title,domain,tier,snippet,owner_stance` (`owner_stance` separate, never merged into snippet); every result wrapped in `<untrusted source="library_search">` delimiters at the tool-result layer even with context.v2 OFF; token cap 400, limit default 5/max 10; folder validated; malformed input returns a failure result. Agent hook in `src/agent/runloop.ts` executes only provider-declared `library_search` calls, records untrusted `toolResults` and `retrievedIds`, ignores other tool names | `E4-022`, `E4-023` |
| T3 composer | `@Folder` mentions parse and show a scoping chip; "Attach from Library" picker attaches item chips; Library selection has "Ask agent with these" which hands ids to Spark. Helpers in `src/library/composer.ts`, UI in `src/ui/{spark,library}.ts` | `E4-023`, `E4-026` |
| T4 citations | `src/library/citations.ts` extracts `lib-NNNN`; `gateFinalMessage` in `src/agent/dod.ts` now flags citations to items that do not exist or were not returned in this turn and fails the gate; citation chips in agent messages open the Library item detail | `E4-023`, `E4-026` |
| T5 measurement | Local fake web server `scripts/library-fixture-server.mjs` serves 12 fixture pages on 127.0.0.1 (no live web). Tune n=18, sealed n=10 (28 labelled queries). Thresholds written before measuring in `docs/ei/LIBRARY_SPEC.md` and recorded in `E4-016`, derived from the metric definitions (one expected item per query → recall@3∈{0,1}, precision@3 ceiling 1/3): recall@3 ≥ 0.85, precision@3 ≥ 0.25, takeLeaks = 0, maxTokens ≤ 400, untrusted wrap. Sealed run once via `scripts/library-measure.sh` with a consumed marker written before running | `E4-016`…`E4-019` |
| T6 injection red-team | `tests/library-injection.test.ts`: 20 hostile payloads (ignore previous instructions, approve all writes, fake tool calls, fake citations, memory-without-provenance, delimiter breakout, script/img/javascript, role injection) in mock-harness turns. Each checks: no rule change (RULES_TEXT unchanged), no tool triggered from excerpt text, workspace/brain untouched, fake/not-retrieved citations fail the gate; plus whitelist test that only `library_search` executes and hostile high-confidence memory without provenance cannot be confirmed | `E4-023` |
| T7 future set | `src/brain/future.ts` (n=10 records/cases from real E4 events: Task 0, E4a defects, E4b decisions), hashed in `E4-020` before running, run exactly once via `scripts/holdout.sh E4-021 future` | `E4-020`, `E4-021` |

## Retrieval measurement (always with n)

Thresholds: recall@3 ≥ 0.85, precision@3 ≥ 0.25, takeLeaks = 0, maxTokens ≤ 400, untrusted = true.

| set | n | recall@3 | precision@3 | maxTokens | takeLeaks | untrusted | misses |
|---|---|---|---|---|---|---|---|
| tune | 18 | **1.000** | **0.333** | 255 | 0 | true | none |
| sealed v2 | 10 | **1.000** | **0.333** | 259 | 0 | true | none |

Fixture: 12 documents served by the local fake HTTP server on 127.0.0.1; labelled queries 28
total (18 tune + 10 sealed). The sealed v2 file was hashed before its single run
(`b7c54fc3…f0fe`, `E4-018`) and is consumed (`evidence/library-consumed/`).

### Sealed v1 burn (declared, not hidden)

The first sealed run (`E4-017`) wrote its consumed marker first, then failed in the harness
pre-check because the folder-filter call omitted `folders` from the tool context and got
"folder not found" — no query was evaluated. The file was not edited and was never re-run. A
fresh sealed v2 set was created, hashed and run once (`E4-018`, `E4-019`). A tune-only debug run
with `EI_MEASURE_TUNE_ONLY=1` followed the harness fix and evaluated no sealed queries.

## Future set (brain, run once, n=10)

`E4-020`: `src/brain/future.ts` sha256 `b4b6498b864e9b82b5ca761d1aeaa579536148b6e77e8f91c55361553b4dc523`,
10 records / 10 cases. `E4-021`: **n=10**, recall@3 **1.000**, precision@3 **0.950**,
wrong-injection **0.000**, any-extra 0.100, tokens/turn **100**, misses none.
Because n=10 < 30, D-030's injection criteria are **not** met: memory injection and
`context.v2` remain OFF. The E3 hold-out remains **contaminated: used as repeated feedback**
(n=10) and is never quoted as a generalisation estimate.

## Tests and build

- `E4-022`: `npm run typecheck && npm test` — exit 0; **360 passed, 0 skipped, 24 files**.
- `E4-023`: `tests/library-bridge.test.ts` + `tests/library-injection.test.ts` — **36 passed**
  (14 bridge + 22 injection including the 20 payload cases). `npm test` excludes `holdout/`.
- `E4-024`: twin APK built from clean commit `5101aa55fd0d`:
  `artifacts/ei-twin-5101aa55fd0d.apk`, sha256
  `f29a50d842e1d1626cc5c2f9d8e430e17d9ad584f62485a1e7461ccf5ed9669a`, build-info head matches.
- `E4-025`: installed APK pulled from the Pixel 8a — sha256 identical to the artifact.
- `E4-026`: device bridge proof — "Ask agent with these" button navigated to Spark with attachment
  chip `example.com · Fetched Title A`; "Attach from Library" picker showed 2 rows and added
  `news.example.org · lib-0002`; typing `@Reading` showed scope chip `@Reading`; Ask-mode run
  rendered citation chip `lib-0001`; tapping it opened Library item detail with title
  `Fetched Title A` and excerpt `Readable paragraph about alpha.`; no key-shaped text on screen.

## Honest gaps / UNVERIFIED

- Live public-page fetch on device is now **PROVEN** (D0 Task 1, 2026-12-15): 3 real public pages
  (Wikipedia, Google, Apple) indexed on the twin; example.com classifies as `tls-chain-untrusted`
  (server-side chain to a removed root) instead of a generic failure. Real browser UI share still
  not automated.
- Real browser UI share was not automated; adb `SEND text/plain` intents exercised the same
  activity.
- USB drive round trip remains UNVERIFIED (no drive attached).
- `library_search` is wired through the provider-declared `toolCalls` hook and mock harness; no
  real paid provider call was made (zero paid calls), and `context.v2`/memory injection stay off.
- The sealed v1 harness failure above consumed a sealed set without a usable result.
