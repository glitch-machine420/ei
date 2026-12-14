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
