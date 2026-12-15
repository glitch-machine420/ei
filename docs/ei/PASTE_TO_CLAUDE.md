# ei — digest (paste to reviewer)

**Where the build is.** E0, E1, E2, E2b, E1b, E3a, E3b, E4a and E4b gates passed with evidence;
PROGRESS says **61%**. Tree clean at tag `gate-e4b`; bundles `artifacts/ei-gate-e4a.bundle` and
`artifacts/ei-gate-e4b.bundle`. Tests **360 passed, 0 skipped, 24 files**; typecheck clean.
E4b twin APK built from clean tree `5101aa5`, sha256 `f29a50d8…669a`, installed APK pulled and
sha-compared, stamp == HEAD. Zero paid model calls; no keys in files/logs/screenshots.

**Task 0 repairs.** Hold-out execution moved out of `npm test` into `scripts/holdout.sh
<ledger-id> <e3|future>`: it hashes the set, writes `evidence/holdout-consumed/<set>-<sha>.json`
before running, and refuses a second run. The E3 hold-out is **contaminated: used as repeated
feedback, n=10** — never quoted as a generalisation estimate. Two skipped snapshot tests now run
from the committed device snapshot (0 skipped). Real R-CTX definitions were found read-only in
the reference repo and made authoritative in `CONTEXT_SPEC.md` (D-027); gaps recorded. Injection
switch-on criteria written before measurement in `BRAIN_SPEC.md` §9 (D-030). Threshold 0.5→0.30
provenance recorded (D-029; came from observed result, unreachable ceiling 20/54=0.3704).

**E4a — Library.** Minimal spec in `docs/ei/LIBRARY_SPEC.md` (VOTS redesign notes SPEC-MISSING).
Store with canonical dedupe, credential redaction before storing, folders, schema v2 migrations,
editable tiers, metadata-only. Translucent SEND `text/plain` receiver + share sheet: saves
immediately into last-used folder, preview row/folder chip/take/Done/Undo; untouched sheet
auto-closes at ~3 s into a 3 s Undo snackbar then returns to source. Native-only fetch pipeline
(`EiFetch` one-hop, no cookies/redirects, SSRF guard incl. DNS re-checked every hop; JS redirects
≤5 with loop detection, 2 MB cap, content-type allowlist, login walls private, WorkManager retry
charging/unmetered/battery not low/3 attempts). Library page: header, folder chips, date groups,
letter source tile (never a remote `<img>`, so WebView makes no network fetch), fetched title
(never from take), take quote, tier badge, status dot, swipe delete/Undo, swipe move, long-press
select, composer + clipboard shortcut, portrait/landscape screenshots. Hash-chained snapshots in
`ei-home/library/`, tamper quarantine fail-open. 36 red-team cases. Device proof: adb SEND intents,
DOM proof, native SSRF guard refusals, no key-shaped text.

**E4b — brain bridge.** BM25 over title/excerpt/take with folder filter, incremental rebuild,
fail-open. `library_search` is read-only in every mode, returns `owner_stance` separate from
`snippet`, wraps EVERY result as untrusted delimited data even with context.v2 OFF, caps tokens
at 400. `@Folder` mention scoping, Attach from Library picker, Ask agent with these handoff.
Library citations feed the E3a evidence gate: non-existent or not-retrieved-in-turn ids fail the
final message; citation chips open the item detail. 20 hostile injection payloads across
mock-harness turns: no rule change, tool trigger, memory write or gate pass. Device bridge proof
green.

**Measurement (always with n).** Fixture library served only by local fake HTTP server on
127.0.0.1 (12 docs; no live web). Thresholds written before measuring from metric definitions:
recall@3 ≥ 0.85 (at most one miss in n=10), precision@3 ≥ 0.25 (75% of 1/3 ceiling), takeLeaks 0,
tokens ≤ 400, untrusted. Tune **n=18**: recall@3 1.000, precision@3 0.333, maxTokens 255.
Sealed v2 **n=10**: recall@3 1.000, precision@3 0.333, maxTokens 259, takeLeaks 0. Sealed v1
(sha `6a58a5f7…bf61`) was consumed in `E4-017` by a harness folder-context bug before any query
was evaluated; never re-run; fresh sealed v2 (sha `b7c54fc3…f0fe`) sealed in `E4-018` and run
once in `E4-019`. Future set **n=10** (sha `b4b6498b…c523`, `E4-020`) run once in `E4-021`:
recall@3 1.000, precision@3 0.950, wrong-injection 0.000, any-extra 0.100, tokens/turn 100,
misses none. Because n=10 < 30, D-030 criteria are not met: memory injection and context.v2
remain OFF.

**Honest gaps.** (a) No real provider key ever used; live model lists and real `count_tokens`
calibration UNVERIFIED; no paid call. (b) Memory injection/context.v2 OFF pending owner GO.
(c) USB drive round trip UNVERIFIED (no drive attached). (d) Live public-page fetch on the twin
device UNVERIFIED — OS rejected the TLS chain on a real share; indexed path proven via fake
transport and native guard proven on device. (e) Real browser UI share not automated; adb SEND
intents used. (f) Sealed v1 consumed by harness bug (declared); E3 hold-out contaminated n=10.
(g) `library_search` wired via provider-declared toolCalls mock harness only; no real model
turn made a live tool call. (h) Ledger ids E1B-002/E1B-004 remain absent; nothing renumbered.

**Owner asks (batched).** Confirm `docs/ei/LIBRARY_SPEC.md` minimal version; confirm
`CONTEXT_SPEC.md` R-CTX reconciliation; GO/no-Go for injection/context.v2 later; optionally
provide one real provider key, one USB round trip, and one real browser share; acknowledge the
declared sealed v2 replacement.

**Next.** E5 (build & preview) is not started and must not start without your GO.
