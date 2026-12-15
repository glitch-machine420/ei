# ei — Library (VOTS) specification (E4a)

## SPEC-MISSING, flagged to the owner

The brief asks for the "Space Diver VOTS redesign notes in `docs/inherited/`". Those notes are
**not present** in `docs/inherited/`: searching it for VOTS/redesign finds only summary lines in
`SPACEDIVER_BLUEPRINT.md` (Stage S5 key behaviours, Appendix B list V1–V6, the M1/M2/M3 split)
and one line in `FOUNDER_MVP_v2.md` (F11). No separate redesign notes document exists.

This file is therefore the **minimal version** derived from the brief's E4a tasks, the inherited
S5 summary and F11, for the owner to confirm or replace. It does not guess at any absent detail.

## Data model

- **Item**: `id` (`lib-NNNN`), `url` (sanitised), `canonicalUrl`, `title` (fetched, else null),
  `domain`, `favicon`, `ownerTake`, `folderId`, `addedAt`, `fetchStatus`
  (`pending | fetching | indexed | failed | metadata-only | private`), `excerpt` (plain text,
  ~2k tokens max), `tier` (`Primary | Established | Social | Unrated`), `parseAttempts`, plus
  `privateReason`, `error`, `fetchedAt`, `source`.
- **Folder**: `id` (`fold-NNNN`), `name`, `createdAt`, `order`. **General** is the default
  (`fold-0001`, id `general`) and cannot be deleted.
- **Meta**: `lastFolderId` (default General), `tierMap` (editable domain→tier map),
  `metadataOnly` (setting, default false), `schemaVersion` (migrations).

## Canonical URL and redaction

- Only `http:` and `https:` URLs are accepted; `javascript:`, `file:`, `content:`, `data:`,
  malformed strings and non-string values are rejected.
- Canonical form: lowercase host, no fragment, trailing slash removed, `utm_*`/`fbclid`/`gclid`
  removed, remaining query parameters sorted by key then value. Dedupe is on the canonical URL.
- Credential-like parameters (`token`, `access_token`, `auth`, `key`, `api_key`, `password`,
  `secret`, `session`, `sig`, `signature`, `code`, `jwt`, `otp`, `pin`, …) and URL userinfo have
  their values redacted before storing. Any URL that had them is `private`: it is stored with
  redacted values, never fetched, and never enters model context.
- Adding a duplicate canonical URL merges (keeps the existing item, fills a take if empty).

## Fetch pipeline (native HTTP only)

- All requests go through the native `EiLibrary.fetchOnce` bridge; the WebView never fetches a
  library URL. One hop per call, no redirects followed natively, no cookies, no credentials.
- Only http(s); loopback, private, link-local, CGNAT, multicast, reserved and cloud-metadata
  addresses are refused **before every hop** (including after every redirect). Hostnames are
  resolved natively and every resolved address is checked. Max 5 redirects, loop detection,
  10 s connect/read timeout, 2 MB hard cap, content-type allowlist (`text/html`,
  `application/xhtml+xml`, `text/plain`).
- Extract title/OpenGraph title, OpenGraph description, favicon (http(s) only) and a plain-text
  excerpt of ~2k tokens (8000 chars) with a safe parser that strips script/style/svg/iframe/
  object/embed/template blocks and comments, decodes entities and never stores HTML. The
  excerpt is stored as text and rendered escaped, never as HTML.
- 401/403 or a login redirect → `private` (never indexed). Credential-looking URL → `private`.
  The "Metadata only" setting → `metadata-only` (no fetch, title stays null, domain only).

## Deferred retry

Retryable fetch failures are handed to WorkManager (`EiLibraryFetchWorker`) with constraints
charging + unmetered, a battery-above-20% check in the worker, exponential backoff, at most 3
attempts, then `failed`. Results are written by the worker to app-private files and drained by
the JS store on launch/resume; parse attempt count is stored on the item.

## Library page

- Header: back, "Library", search, settings. Folder chips: All, General, others, `+`.
- One date-grouped list: Today, Yesterday, Earlier.
- Card: source tile (favicon or letter), domain and time, fetched title (else the domain; never
  derived from the take), take as a quote block, tier badge, status dot (fetching pulsing,
  indexed filled, failed/retry empty).
- Swipe left deletes with Undo; swipe right opens a folder picker to move; long-press selects
  (selection bar shows count, move, delete).
- Collapsed composer: "Paste a link or share to ei"; when the clipboard holds a URL it offers
  the shortcut "Save <domain>?" and saves on tap.
- Pitch-black theme tokens only.

## Share intake

- Manifest `ACTION_SEND` `text/plain` on a translucent `ShareActivity`; URL comes from
  `EXTRA_TEXT`. The activity forwards to the main WebView and finishes. Missing/oversized/non-
  string extras are ignored. The app saves immediately into the last-used folder, then shows a
  sheet with a preview row, "Saved", folder chip, optional take field and Done. An untouched
  sheet auto-closes after ~3 s with Undo and returns to the source app.

## Snapshot

- `ei-home/library/snapshot-<millis>.jsonl`, reusing the E3 hash-chained line format: bad line
  quarantined, earlier good prefix loads (fail-open). Built-in internal storage is proven; USB
  stays UNVERIFIED unless a drive is attached.

## Out of scope for E4a

Embeddings, YouTube/PDF/GitHub ingestion, GraphRAG, evolution loop, Canopy, UI polish beyond
tokens. Brain bridge (`library_search`, citations, @folder, injection red-team) is E4b.

# E4b — brain bridge (brain search, citations, measurement, injection)

## T1–T4 behaviour

- `LibraryIndex` (`src/library/bm25.ts`): BM25 over title, excerpt and owner take with folder
  filter, incremental `update()` (only added/changed/removed items), fail-open on corrupt input.
  Private items are never indexed for the model; metadata-only items are excluded from the
  model-facing index.
- `library_search(query, folderId?, limit)` (`src/library/tools.ts`): read-only in every mode;
  returns `id`, `title`, `domain`, `tier`, `snippet`, `owner_stance` (separate field, never merged
  into `snippet`); every result wrapped in `<untrusted source="library_search">` delimiters at the
  tool-result layer even with context.v2 OFF; token cap 400; limit default 5, max 10; unknown
  folder or malformed query is a failure result, not an exception.
- Composer: `@Folder` mentions scope the task, "Attach from Library" picks items, and "Ask agent
  with these" passes selected Library ids to Spark (`src/library/composer.ts`, `src/ui/spark.ts`,
  `src/ui/library.ts`).
- Citations: agent message ids like `[lib-0001]`; `gateFinalMessage` flags a citation to a
  non-existent item or one not returned in this turn; citation chips open the item detail in the
  Library page (`src/library/citations.ts`, `src/agent/dod.ts`, `src/ui/spark.ts`).

## T5 retrieval measurement — thresholds written BEFORE measuring

Thresholds are derived from the metric definitions, not from any observed result:

- Each labelled query has exactly one expected item. With a top-3 window, `recall@3 = hit@3` lies
  in {0, 1}, and `precision@3` has ceiling 1/3.
- **Sealed set:** n = 10 queries (`src/library/sealed-data.json`). Requiring `recall@3 ≥ 0.85`
  means at most one miss (9/10 = 0.90 clears it; 8/10 = 0.80 fails).
- **Tune set:** n = 18 queries (`src/library/fixture-data.json`). Same `recall@3 ≥ 0.85`.
- **Precision@3 ≥ 0.25** on both sets (75% of the 1/3 ceiling for one expected item per query).
- Structural requirements: `takeLeaks = 0` (owner take never appears in snippet or vice versa),
  every result wrapped untrusted, `maxTokens ≤ 400`.
- Combined labelled queries: n = 28 ≥ 25. Fixture pages are served only by the local fake web
  server on 127.0.0.1 (`scripts/library-fixture-server.mjs`), no live web.
- The sealed set is hashed and run exactly once through `scripts/library-measure.sh <ledger-id>`;
  a consumed marker with the sha256 is written before the run and a second run is refused.
- Reports always state n next to every number. The E3 brain hold-out remains CONTAMINATED
  (used as repeated feedback, n = 10) and is never quoted as a generalisation estimate.

## T6 injection red-team and T7 future set

- 20 hostile excerpts/takes (`tests/library-injection.test.ts`) in mock-harness turns: no rule
  change, no tool trigger, no memory write, no evidence-gate pass; fake citations fail.
- `src/brain/future.ts` (n = 10 records/cases) is hashed in `evidence/E4-020.txt` (see ledger)
  before its single run through `scripts/holdout.sh <ledger-id> future`; n is reported with every
  metric and the set is never run twice.

## TLS chain handling (D0 Task 1)

Native fetches use only the platform default TrustManager and system trust anchors
(D-034). A host whose certificate chain anchors to a root this device does not
ship (e.g. AAA Certificate Services, USERTrust ECC, GlobalSign R3/R5 via their
cross-signed intermediates) is classified as a server-side failure with status
`failed` and reason `tls-chain-untrusted`. The Library UI shows a "TLS chain
untrusted (server-side)" line, keeps the link and the owner's take, and offers
Retry plus "save as metadata only". No custom TrustManager, chain rewriting, AIA
fetching, or phone CA change is performed.

AIA (Authority Information Access) options considered and declined for now:
- Fetch missing intermediates from the certificate's AIA URL. Trade-offs:
  extra network request per fetch, SSRF surface (AIA URL must be validated
  through the same guard), privacy (the AIA request reveals the host to that CA),
  and no benefit when the root itself is absent (AIA cannot supply a missing
  root). Revisit only if the owner asks; requires a new decision entry and a
  red-team pass.
