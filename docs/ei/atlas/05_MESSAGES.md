# 05 — Messages: every user-facing string, when it appears, calmer rewrites

Source strings are quoted from code (file:line). "Target" = suggested
calmer rewrite where tone is harsh/technical/jargon (owner req 5: calm,
specific, recoverable). Only messages that *reach the user* are listed;
pure log strings excluded. Invented samples only.

## Spark / runs (`src/ui/spark.ts`, `src/agent/runloop.ts`, `src/agent/dod.ts`)

| Message (today) | When | Source | Target rewrite |
|---|---|---|---|
| "No provider configured yet. Add one in Settings → Providers — your key stays on this phone. Nothing was sent." | Run with no provider (release) | spark.ts:407 | keep (already calm) |
| "Budget reached: <reason>. Raise the cap in Settings → Providers or wait for tomorrow. Nothing was sent." | Governor refusal | spark.ts:416 | "Today's limit for this provider is reached, so nothing was sent. You can raise the limit in Settings, or carry on tomorrow." — **and build the missing Settings control** |
| "asking the provider for a plan…" | Run starts | runloop.ts:77 | keep |
| "answered — no plan or writes were proposed" | Ask-mode answer | runloop.ts:119 | keep |
| "plan ready — waiting for your approval" | Plan proposed | runloop.ts:133 | keep |
| "plan rejected — nothing was changed" / "change rejected — the workspace is unchanged" | Rejects | runloop.ts:168,196 | keep (exemplary) |
| "blocked — <SECURITY_VIOLATION message>" | Path escape attempt | runloop.ts:151 + writegate | "That change points outside your chosen folder, so it was stopped. Nothing was written." (hide SECURITY_VIOLATION code) |
| "<N> change(s) awaiting your review — nothing applied yet" | Pending writes | runloop.ts:221 | keep |
| DoD headlines: "done — every checklist item has evidence" / "not done — N item(s) failed" / "not done — N item(s) still unproven" / "not done — the final message claims more than this turn's evidence shows" | Run end | dod.ts:73-79,109-112 | keep honest pattern; "unproven" → "not checked yet" |
| "No file exists after approval." | Machine verify, empty ws | spark.ts:144 | "The approved change didn't produce a file, so this isn't marked done." |
| "Machine check: N file(s) present (…)" | Verify detail | spark.ts:145 | keep (evidence tone) |
| Advanced chips: "provider: mock (demo)", "workspace: demo workspace", "traces: off (no consent)" | Advanced on (unreachable) | spark.ts:310-312 | plain labels; "demo workspace" → "temporary workspace (files won't be saved)" |
| Twin note: "No run yet. Build mode with the offline mock provider proposes one file write, so you can approve or reject a real hunk diff." | Twin, no run | spark.ts:329 | release equivalent exists; twin-only wording ok |

## Providers (`src/ui/settings.ts`, `validate.ts`, `budget.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| Verdict line: "`<state> · <statusClass> · <type?> · <message>`" e.g. `bad-key · 401 · key rejected…` | After validate/fetch | settings.ts:385 | **Worst offender**: render only the human message + one calm next step. e.g. "That key wasn't accepted (401). Check you copied the whole key, then try again." |
| "paste a key first — ei cannot validate without one" | Save empty key | settings.ts:409 | "Paste your provider's key to continue." |
| "no key saved — add one first" | Fetch w/o key | settings.ts:378 | keep pattern, capitalise |
| "the key could not be saved: <native error>" | Keystore fail | settings.ts:447 | + recovery: "…Try again; if it keeps happening, restart ei." |
| "no key saved for OpenRouter" (refused) | Special-case probe | validate.ts:86 | "Add a key for this provider first." |
| "the provider response was too large to read" | Oversize body | validate.ts:108,162 | "That provider sent more than ei can read at once. Try again, or choose another provider." |
| "the request could not be built" | Client build fail | validate.ts:42,63 | "ei couldn't prepare that check. Try again." (+ keep detail in advanced) |
| "budget state unavailable (<code>)" / "daily budget reached (N tokens)" / "task budget reached (N tokens)" / "budget reached" | Governor | budget.ts:65,79,82,89 | plain: "ei can't read today's usage right now, so it stopped." / "Today's budget is used up (N tokens)." |
| "provider deleted" | After delete | settings.ts:477 | keep |
| Hint: "No provider yet. ei needs one to run anything…" (+ button) | Spark, 0 providers | spark.ts:251-255 | keep (model calm copy) |
| Empty list: "No providers yet. Add one and paste its key — …never sent back to the app." | Settings list | settings.ts:118 | keep |

## Files (`src/ui/files.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| "broad root in use — ei keeps its own files in ei-home" | Acked broad root | files.ts:256 | keep meaning; "You're using a wide folder. ei keeps its own files in ei-home." |
| Broad-root card body (dedicated-folder advice) | Unacked broad root | files.ts:94-98 | keep |
| Conflict: "<path> already exists in that folder. ei never overwrites silently." + buttons overwrite it/cancel | Name clash | files.ts:219-225 | keep copy; swap button emphasis (cancel primary-safe) |
| Purge confirm: "purge permanently? … is removed for good. This cannot be undone." | Purge | files.ts:621-622 | keep; add filename not id |
| "restored <id>" / "purged <id>" | Trash ops | files.ts:610,634 | use item *name*, not trash id |
| "<mode> cancelled — nothing was overwritten" | Transfer cancel | files.ts:477 | keep |
| "the drive stayed disconnected, so nothing was written" | Copy after disconnect wait | files.ts:586 | keep (exemplary) |
| "External drive disconnected. Operation paused." | Transfer pause | files.ts:137 | keep |
| "<mode> failed: <native error>" | Transfer fail | files.ts:588 | append recovery: "…Your files are unchanged." when true |
| "unknown origin" | Trash meta (older items) | files.ts:160 | "Original place not recorded" |
| `SECURITY_VIOLATION: …` (empty path/absolute/backslash/nul/encoded traversal/escapes root) | Guard rejects | workspace/native.ts:105-118 | never show code: "That name isn't allowed. Use letters, numbers and spaces." per-cause |

## Library (`src/ui/library.ts`, `src/library/pipeline.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| Status words: indexed/fetching/waiting to fetch/metadata only/private/failed/retry scheduled | Card dot title + detail | library.ts:118-125 | "waiting to fetch"→"waiting"; keep rest |
| "TLS chain untrusted" (card + detail mono) | TLS failure | library.ts:124,241 | "This site couldn't be verified securely on this phone. Your link and note are kept." (detail body already calm — promote it to the chip) |
| Detail private note: "This item is private (<reason>); its page text was never fetched…" reasons: "login wall or credential-looking link" | Private item | library.ts:234 | "ei didn't fetch this page because it looks private (it may need a sign-in, or the link contains personal details)." |
| Detail TLS note (full calm paragraph) | TLS detail | library.ts:242 | keep verbatim |
| Fetch errors: "body exceeds 2 MB", "too many redirects", "redirect without location", "malformed redirect", "login redirect", "redirect loop", "login wall (<status>)", "content type not allowed: …", "network: …", "redirect target refused" | Pipeline failures (detail/card) | pipeline.ts:104-170 | map each to one calm sentence + recovery (Retry / metadata-only). e.g. 2 MB → "This page is too large for ei to save (over 2 MB). You can save just its title and link." |
| Notices: "saved <domain>" / "already saved <domain>" / "not saved: <reason>" / "paste a link first" / "folder <name> added" / "removed from library" | Save/delete ops | library.ts:469-620 | capitalise; "not saved: invalid link" → "That doesn't look like a link. Paste a full address starting with https://." |
| "share not saved: <reason>" | Share intake refuse | library.ts:478 | + recovery sentence |
| Snapshot: "exported N item(s) to <path>" / "export failed: …" / "no snapshot found in ei-home/library" / "import refused: …" / "imported N item(s); K line(s) quarantined" | Snapshot ops | library.ts:706-743 | plain: "Saved a backup copy." / "That backup couldn't be read, so nothing changed." / "N damaged lines were skipped; the rest imported." (hide path unless advanced) |
| "tier set for <domain>" | Tier change | library.ts:703 | keep |
| Empty: "No links here yet. Share a link from any app or paste one below — it is saved at once in <folder>." | Empty list/filter | library.ts:187 | distinguish no-filter-results: "No saved pages match that search." |
| Undo snack text (library-undo/share-snack) | After delete/share-save | library.ts:316,378 | keep + "Undo" chip (exists) |
| Missing: "That item is no longer in the library (<id>)." | Citation to deleted item | library.ts:229 | keep, drop id |

## Brain (`src/ui/brain.ts`, `src/brain/store.ts`)

| Message | When | Source | Target |
|---|---|---|---|
| "memory is not fully trusted: <reason>" | Corrupt/too-new log | brain.ts:55 | "Some saved memory couldn't be read safely (<reason>). The readable records are shown below." |
| Store reasons: "store schema vX is newer than this build…; memory left empty", "N unreadable event(s) skipped", "store unreadable: …" | Load failures (via banner) | store.ts:168-191 | plain versions as above |
| Empty: "Nothing recorded yet. Memory records decisions and failures only after you confirm them." | No records | brain.ts:60 | keep |
| Consent: "recording: granted/unset/denied · turn recording on/off" | Inspector | brain.ts:53 | "Memory recording is on/off" |
| Snapshot msgs (mirror library, "events", "ei-home/brain", "quarantined") | Brain snapshot | brain.ts:98-130 | plain versions; hide paths |
| Delete confirm: "Deleting <id> removes it from memory, from the graph and from Project DNA. This cannot be undone." | Delete record | brain.ts:91 | "Delete this memory? It will also leave Project DNA. This can't be undone." |
| Guard msgs (mostly internal): "memory consent is not granted; nothing was recorded", "a record needs a title and a text", "evidence does not resolve: …", "no record <id>", "<id> is <status>; only a proposal can be confirmed" | Engine guards (may surface via notices) | store.ts:228-300 | user versions: "Recording is off, so nothing was saved." etc. |

## Sheets, confirms, empties, toasts (cross-screen)

| Message | When | Source | Target |
|---|---|---|---|
| Provider delete: "Delete <name> and its stored key? The saved key is destroyed; the model list cache is cleared. This cannot be undone." + "delete for good" | Provider delete | settings.ts:218 | keep (add: "You can add the provider again later.") |
| "working…" (sheet header) | Busy in settings | settings.ts:249 | "Please wait…" |
| Build tab paragraph ("Soon you will ask ei to build… Nothing about this tab is faked…") | Build tab | shell.ts:56 | keep verbatim (honesty exemplar) |
| About-ei paragraph | Settings list | settings.ts:125-131 | keep; split claims into bullets for scanning |
| Attach empty: "The library is empty. Share a link or save one from the Library tab first." | Attach picker | spark.ts:275 | keep |
| Models empty: "No model list yet. Validate, or refresh — the list is cached for 30 minutes." | Provider detail | settings.ts:201 | "No models loaded yet. Tap Validate or Refresh models." |
| "No run yet. Add a provider in Settings → Providers to start — nothing is sent until you do." | Spark release empty | spark.ts:330 | keep |

## Tone audit summary for the designer

Worst (fix first): (1) provider verdict code-dump, (2) SECURITY_VIOLATION
codes reaching status lines, (3) pipeline error codes on library cards,
(4) snapshot path/quarantine jargon in notices, (5) "TLS chain untrusted"
as the *short* label. Best (keep as house style): rejects, broad-root,
drive-disconnected, TLS detail paragraph, no-provider hint, Build tab.
Global rule (req 5): no all-caps codes, no raw ids where a name exists,
every error names cause + recovery + "nothing was changed/sent" when true.
