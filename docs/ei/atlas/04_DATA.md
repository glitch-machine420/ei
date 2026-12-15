# 04 — Data: every entity, lifecycle, and what the user can see/change

Storage truths that constrain design: keys never in JS storage; sessions
strip task text; brain/library are append-only event logs exported as
hash-chained JSONL snapshots. Sample values invented.

| Entity | Shape (where) | Lifecycle | User sees / can change |
|---|---|---|---|
| **Provider** | id, kind (openai/anthropic/gemini/openrouter/openai-compatible), name, baseUrl, keyRef, defaultModel (`providers/store.ts`, `registry.ts`) | add (validate) → active/inactive → pick model → delete (key destroyed) | list/detail/add screens; edit name/URL only at creation today (no edit screen) |
| **Key** | Native Keystore entry; JS holds keyRef + last4 only (`keys.ts`, `EiKeysPlugin.java`) | saveKey → keyInfo(last4) → deleteKey | "saved ····wxyz"; never viewable/copyable/exportable |
| **Model** | id, label?, contextTokens? from provider GET; cached 30 min (`settings.ts` fetchModels) | fetched on validate/refresh → pick default | picker list (● default), search filter; capabilities sourced (api/registry/user/unknown) — catalogue layer PLANNED UI |
| **Run** | id, task (stripped on save), mode, phase, statusLine, messages, plan, writes, DoD (`types.ts`, `session.ts`) | create→plan→approve→writes→verify→done/rejected/blocked; saved 7d TTL | Spark cards; restored runs display-only |
| **Plan** | title, rationale, steps[{id,text}] (`types.ts`) | proposed→approved/rejected (once) | plan card; approve/reject |
| **Write proposal** | id, path, diff{hunks,created}, status proposed/approved/rejected (`writegate.ts`) | proposed→approved(applied+flushed)/rejected | write card diff; approve & apply / reject per file |
| **DoD check** | id,label,status pass/fail/unverified,detail (`dod.ts`) | derived during run | done card; read-only |
| **Workspace root** | uri,name,kind(internal/external),writable,volumeRoot,entryCount (native RootInfo) | pick (SAF) → ack broad → lose/re-pick (`rootguard.ts`) | Files chips+breadcrumbs; choose/ack actions |
| **File/folder** | name,path,isDirectory,size,lastModified (native listing) | browse→preview(copy/move/rename/trash) | list+preview; ops via sheets |
| **Copy/transfer** | copyId,bytes,total,percent,state copying/paused/resumed/conflict/done/cancelled/failed (native) | start→progress→done/cancelled/failed | transfer card % + pause/resume/cancel |
| **Trash item** | id,name,kind,bytes,originalPath,trashedAt,indexed (native) | trash→restore/purge(confirm) | trash panel restore/purge/close |
| **Library item** | id lib-NNNN,url,canonicalUrl,title?,domain,favicon?,ownerTake,folderId,addedAt,fetchStatus,tier,parseAttempts,excerpt,error?,privateReason?,source (`library/types.ts`) | save(pending)→fetching→indexed/failed(private/metadata-only)→retry/metadata-only→delete(+undo) | card/detail; select/move/delete/retry/mark-metadata |
| **Library folder** | id fold-NNNN,name,createdAt,order; General=fold-0001 const | create(+ chip) → move items in (no rename/delete UI today — UNKNOWN) | chips All/<folders>/+; move sheet |
| **Tier rating** | domain→Primary/Established/Social/Unrated map in Library meta | set per domain (settings) | tier selects; card chips |
| **Memory record (Brain)** | id dec-/fail-NNNN,kind decision/failure/constraint,title,text,workspace,scope,status proposed/active/superseded/retracted,confidence,provenance{traceIds,evidenceRefs},createdBy,supersedes,tags,principle, failure fields… (`brain/types.ts`) | propose→confirm(owner)→active→supersede/retract/delete (events) | inspector list/detail/delete; consent toggle; counts/DNA |
| **Brain event** | seq,ts,type propose/confirm/supersede/retract/delete (`brain/types.ts`) | append-only log; snapshot export/import | counts "log N"; snapshot file |
| **DNA (derived)** | lines derived from active principle decisions (`brain/dna.ts`) | recomputed; stale flag if principles changed | "DNA lines N [· stale]" — read-only today |
| **Evolution proposal** | — does not exist in code — | PLANNED (proposal→shadow→approve→promote/rollback) | nothing today (J11) |
| **Ledger entry (project)** | evidence/LEDGER.md rows (dev-process, not app data) | appended per verification cmd | not in app; atlas cites AT-NNN |
| **Snapshot (library/brain)** | hash-chained JSONL lines in ei-home/<dir>/snapshot-<ts>.jsonl | export→import latest (quarantine bad lines) | export/import buttons + notices |
| **Budget state** | dayTokens,dayCap,taskCap,dayKey (native prefs) (`budget.ts`, EiKeysPlugin) | tokens accrue per completion; day rolls over; caps set only via native budgetSetCaps (no UI) | Spark refusal note only; no usage screen |
| **Trace** | id,ts,type,actor,payload(redacted),result,trainable:false (`traces.ts`) | recorded only if consent granted (no UI grant today) | advanced chip "traces: off (no consent)" — no viewer |
| **Session** | envelope{v1,savedAt,state sans task text} localStorage ei-session-v1, 7d TTL | save each run → restore display-only → expire | returning to Spark shows last run |
| **Theme/prefs** | ei-theme, ei-advanced flag (localStorage `prefs.ts`) | set on tap; advanced flag unreachable | swatches; advanced chips (hidden) |
| **Catalogue snapshot** | models.dev dated snapshot, 330 providers (`catalogue/snapshot.json`) | hint layer, bundled; refresh UNKNOWN | no screen yet (PLANNED) |
| **Canopy folder** | ei-home/canopy subfolder exists (initHome) | UNKNOWN purpose in UI (no Canopy screen) | visible only as Files folder |

## Cross-cutting lifecycles a designer must respect

- **Nothing auto-applies:** writes, memory activation, provider activation
  are owner actions. Any new AUTO tier must re-litigate this (07).
- **Append-only memory/snapshots:** "delete" = tombstone event; exports
  carry history. Privacy copy must not promise byte-erasure.
- **Quota numbers to surface honestly:** run snapshot 256 KB, page fetch
  2 MB, model list render 200, session 7 days, model cache 30 min.
- **IDs leak into UI** (lib-0001, dec-0001, fold-0002): citations need them;
  finals should keep ids available but de-emphasise (designer call).
