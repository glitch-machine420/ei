# PASTE_TO_CLAUDE — atlas hand-off (screen list, gaps, questions)

## Screen list with tags (22 files in 02_SCREENS/)

| Screen | Tag |
|---|---|
| splash | REAL (code-proven; not shot — 850ms) |
| shell_chrome (header+dock) | REAL (walked) |
| spark | REAL (real provider; mock demo twin-only) |
| spark_attach_picker | REAL (walked) |
| files | REAL (walked; root listing not shot — personal names) |
| files_preview | REAL (walked) |
| files_row_menu | REAL (code; sheet behaviour G4-proven) |
| files_dest_conflict_sheets (+transfer card) | REAL (code; G3 seeded captures in repo history) |
| files_trash | REAL (walked) |
| library | REAL (walked + seeded captures) |
| library_item_detail | REAL (CAP-library-detail) |
| library_settings | REAL (CAP) |
| library_composer | REAL (walked) |
| library_search | REAL (walked) |
| library_move_sheet | REAL (code) |
| library_share_sheet | REAL (E4a device evidence in history; needs OS share to re-shoot) |
| settings_providers_list | REAL (CAP; test-fixture provider visible) |
| provider_add | REAL (preset+custom; walked form) |
| provider_detail | REAL (CAP; mic chip = disabled stub) |
| brain_inspector | REAL (CAP; consent toggle real) |
| brain_record (+delete confirm) | REAL (CAP) |
| build_soon | MOCK-by-design (honest placeholder) |

Not reachable / not shot on device (code-proven, flagged in INDEX):
splash timing; zero-provider first-run states (device had a test
provider); real-key validate success; budget-cap refusal; offline
states; failed-fetch classes beyond seeded; copy/conflict sheets live;
light themes. No EI_CAPTURE deterministic build exists (PLANNED) —
captures are seeded-twin protocol, documented in screenshots/INDEX.md.

## Completeness checks (recorded in evidence/LEDGER.md AT-004…AT-009)

1. **Route/table cross-check:** route table = shell TABS (files/spark/
   library/build) + settings views (list/add/detail/brain/record/
   delete-confirm/provider-confirm) + 9 sheets/panels enumerated above.
   Device walk tapped all 4 dock tabs, gear, add-provider (+custom kind
   switch), brain list/record/delete-confirm, library
   search/settings/composer/move/attach, files folders/preview/trash.
   Unreachable on device state: zero-provider first-run, splash,
   share-intent sheet, budget refusal, offline — all code-proven and
   marked as such. **Every reachable screen/sheet has an entry.**
2. **CONTROLS + actions:** every `.ei-btn*`/`.ei-file-op`/`.ei-lib-op`/
   `.ei-crumb`/`.ei-icon-btn`/dock/chip class in docs/design/CONTROLS.md
   and all 71 `data-testid`s in code now appear in atlas tables
   (appendix in 03_COMPONENTS.md; verified missing=0 by script).
3. **Fresh-eyes 20 questions** (answered from atlas alone; gaps fixed in
   text or listed under UNKNOWN below): ① write rejected? → J6/spark
   (workspace unchanged; siblings stranded — flagged). ② where's my
   memory? → Settings→brain (buried — flagged). ③ raise budget cap? →
   nowhere (dead end J12 — flagged #2 problem). ④ edit provider URL
   later? → no screen (04_DATA). ⑤ rename/delete Library folder? → no
   UI (UNKNOWN). ⑥ open saved page in browser/full reader? → none;
   excerpt only (detail Known). ⑦ undo file delete? → trash restore
   (files_trash). ⑧ purge undo? → impossible, said plainly. ⑨ export
   everything? → per-subsystem snapshots only (J14). ⑩ first step,
   folder or provider? → provider hint on Spark; folder only asked in
   Files (J1 confusion flagged). ⑪ advanced chips on? → unreachable
   (J15). ⑫ grant traces consent? → no UI (spark Known). ⑬ confirm a
   proposed memory? → no UI entry (brain_inspector Known). ⑭ change
   default model? → provider detail ● (documented). ⑮ which folder
   does a share land in? → last-used (documented). ⑯ offline ask? →
   error strip, nothing sent (J4). ⑰ token usage view? → none (04).
   ⑱ landscape? → same column (07). ⑲ voice? → stub chip only (06).
   ⑳ evolution approve/revert? → does not exist (J11 — biggest gap).
4. **Secrets scan:** regex over docs/ei/atlas/ — no `sk-` keys (only
   false hit "ta**sk-stripped**"), no IPv4, no device serials, no
   bearer tokens. Personal file names excluded by capturing Files
   inside ei-home only. Generic sample values only ("Documents" root
   name, example domains, seeded demo brain records, test-fixture
   provider name `fake-miderr`).

## Gaps / UNKNOWN (designer questions, not guesses)

- Provider **edit** (name/URL after creation): no screen — UNKNOWN intended.
- Library folder **rename/delete**, item **open-in-browser/reader**: absent.
- **Traces viewer** + consent grant UI: absent (recorder exists).
- **Memory creation/confirmation** entry point in-app: absent.
- Evolution/activity-feed **placement**: open decision (below).
- **Canopy**: folder exists; purpose/screen UNKNOWN.
- TalkBack spoken forms, snack auto-dismiss timing, sheet reduced-motion:
  unspecified in code — designer must propose + verify.
- Kind-switch field-overwrite behaviour in add-provider: inferred from
  code, not walk-verified (flagged in provider_add.md).

## Questions for the owner (≤10, with recommendations)

1. **Activity feed home?** → Recommend: panel from Spark header area
   (not a 5th dock tab; dock stays 4). Alternative: its own tab.
2. **Canopy: build, drop, or keep folder-only hidden?** → Recommend
   drop from nav until a screen spec exists; ask before designing.
3. **Advanced toggle:** add a Settings switch (recommended) or delete
   the gate and always show chips? → Recommend visible switch, off default.
4. **Budget caps UI placement + defaults?** → Recommend Settings →
   Providers global section, default 0 = unlimited kept, calm warnings.
5. **Promote Brain out of Settings?** → Recommend a header-adjacent
   entry (e.g. Spark "memory" link) after redesign; keep Settings copy.
6. **Publish risk tiers as "everything needs approval"** (today's truth)
   or design higher auto tiers now? → Recommend publish today's truth;
   auto tiers only with owner-approved rule list.
7. **Skeptic reviewer:** show dissent on plan card before any engine
   work (design-only)? → Recommend yes, as PLANNED surface.
8. **Voice scope v1:** mic input in Spark composer only? → Recommend yes.
9. **Library reading:** excerpt+link enough, or in-app reader? →
   Recommend excerpt + "open original" button first; reader later.
10. **Splash:** keep 850ms brand hold or shorten/skip on warm opens? →
    Recommend ≤400ms + skip on relaunch within a day.
