# Atlas summary (two pages — read this first)

## The idea

ei is a private, phone-only AI agent ("evolving intelligence"). The owner
brings their own provider key (stored in Android Keystore, never shown
again); there is no ei account or server. ei answers questions, and —
its signature — plans small tasks and proposes file changes as diffs the
owner approve/rejects one by one. It keeps a private Library of saved
pages (share-to-save, fetched natively, cited back into answers), works
in one owner-chosen folder with a trash, and records confirmed decisions/
failures in a viewable "Brain". Memory is recorded but **not yet used**;
the evolution engine, builder, and crew are planned, not built. Every
screen honestly labels demo/unknown/missing behaviour.

## Screen map

```
Splash (850ms) → App chrome: header (model chip · gear) + dock
├─ files      Files list · preview card · row-menu/dest/conflict/confirm sheets · trash panel
├─ spark ★    modes ask/debug/build · composer+attach picker · plan card · write-gate diffs · done checklist
├─ library    list+folders+search · composer · settings (tiers/snapshot) · item detail · move/share sheets
└─ build      "coming next" empty state (honest placeholder)
Settings sheet (over any tab): Providers list+themes+About → Add provider → Provider detail → Brain (list/record/delete)
```
22 screen files in `02_SCREENS/`; every sheet/panel/state is written up
with actions, failures, and proof. Captures: `screenshots/` (seeded twin,
current build, portrait + landscape mains).

## The ten journeys that matter most

1. **J5** Run a task → approve a write → see it in Files (the signature flow).
2. **J4/J8** Ask, including with Library attachments/citations.
3. **J2/J3** Add a provider (preset/custom) and validate — BYOK trust moment.
4. **J7** Share a page from another app into Library (+undo).
5. **J13** Recover from failed fetches (TLS/large/private) — honesty showcase.
6. **J9** Browse/move/trash files safely (conflict sheets).
7. **J10** Review/delete memory in Brain (+consent).
8. **J1** First run (provider first; folder second — needs clarifying).
9. **J6** Reject plan/write (safe no-op).
10. **J14** Export/import snapshots (Brain/Library).
Missing journeys (design them new): J11 evolution approve/revert, J12
budget-cap recovery (control doesn't exist), voice, activity feed.

## The ten biggest design problems today

1. **Colour truthfulness (req 5)**: semantic hues are patched defaults, not
   one harmonised palette; theme swatches are indistinguishable teal discs
   in the dark theme (`CAP-settings-list`).
2. **Technical error voice**: provider verdict is a code-dump
   (`bad-key · 401 · …`); `SECURITY_VIOLATION …` and fetch codes like
   "body exceeds 2 MB" reach users raw (05_MESSAGES targets given).
3. **Budget dead end**: Spark says "raise the cap in Settings" — no such
   control exists; hitting a cap strands the owner.
4. **Dead wiring**: "advanced" flag has a handler but no toggle; traces
   consent has no UI at all; two different "consents" (Brain vs traces).
5. **Brain is buried** (Settings → brain) and creation/confirmation of
   memories has no in-app home; provenance refs are dead text.
6. **Library state stickiness**: settings/search/composer/query persist
   invisibly across tabs; delete has no confirm (undo only); TLS short
   label is the harshest string in the app.
7. **Files friction**: tiny `···` targets (40px < 48), preview renders
   below the fold, name-entry reuses sheet styling confusingly.
8. **Spark edges**: restored runs are silently read-only; rejecting one
   write strands siblings; `@@` diff jargon; empty-task run = silent no-op.
9. **Navigation legibility**: no header titles (screen name not rendered);
   Spark's dock item always accent so its active state is invisible;
   40px row targets undercut req 7.
10. **Trust story incomplete**: no activity feed ("what ei did"), no
    evolution surface, Build dock slot is an empty promise — the app's
    differentiators are currently invisible where users look for them.

Full detail: `01_JOURNEYS.md`, `02_SCREENS/`, `05_MESSAGES.md`,
`07_DESIGN_CONSTRAINTS.md`. Hand-off brief: `DESIGN_AI_PROMPT.md`.
