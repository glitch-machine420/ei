# G6 approved-deltas ledger

Every pixel change outside this ledger is a defect. Regions are frame-relative.

| Commit | Surface | Approved delta regions |
|---|---|---|
| G6.1 tokens (575249e) | all frames | Palette + radius everywhere (colour substitution only; layout identical — verified home pair). library-detail: + fetch-status region (capture race, documented) |
| G6.2 shell/home (18a7a5d) | home, spark-pop (header) | Header strip (raised bg/strong border/mono title+chips), serif hero 30px, note left accent rule — header+hero regions only. spark-pop tokens-step capture blank (documented); chain via PRE |
| G6.3 dock (da0c4f9) | all frames (dock) | Spark orb disc + uppercase mono dock labels — bottom dock strip only |
| G6.4 spark (4d1f0dd) | spark-pop | Composer surface (bg+radius) + plan/write top rules + kicker tracking — spark frame regions |
| G6.5 files (f2f8d4f) | files | Panel surface, mono file names/crumbs, warn top rule — files frame regions |
| G6.6 library (9886a6e) | library, library-detail | Serif titles/takes/detail type (Journal voice) — reading-surface regions |
| G6.7 settings/brain (633feeb) | settings, brain | Sheet top rule, kicker tracking, serif notes — sheet regions (provider-record drift documented) |
| G7.1 home removal (e56825e) | all | 4-tab dock + raised orb; default screen Spark; settings +About card; home frame retired |
| G7.2 header slim | all frames | Header: logo+gear only (title/chips hidden, gen-0 deleted); library chevron+title gone |
| G7.3 advanced toggle | spark/settings | Chips+notes hidden by default; +advanced chip in settings |
| G7.4 provider hint | spark (zero-provider) | Hint card above composer; gone once a provider exists |
| G7.5 files rows | files | Row = name+size+···; row-menu sheet (copy/move/trash) |
| G7.6 build tab | build | Arriving-soon surface (new copy) |
| G7.7 copy pass | library, spark(adv) | Tier labels + chip wording |
| G7.8 controls | all screens | Button heights/radius/variants/states; run=lg primary; ghost on cancel/reject; row ops 40px |
| G7.9 theme engine | all (when chosen) | data-theme token overrides; 4 new palettes, all AA |
| G7.10 theme switcher | settings + all frames under chosen theme | +theme row; instant+persisted switch |
| G7.5 redo | header/controls | icon-btn 48dp target; seg+lib-op 40/radius family; engine verified working (table+histogram) |
| G7-A audit (evidence-only) | none (no code) | app-wide 4-team audit **OWNER-PASS** (build 8c96bb6 / APK c795f066); icon-btn fix device-proved post-build |
