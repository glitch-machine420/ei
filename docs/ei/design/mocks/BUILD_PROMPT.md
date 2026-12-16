# BUILD PROMPT — implement the "e"i redesign exactly

> Paste this whole file to a coding agent. It is self-contained: it names the
> visual source of truth, the behavioural source of truth, exact design tokens,
> and an acceptance checklist. Anything not specified here or in the atlas is a
> question to ask, never a guess.

## 0. Sources of truth (read before writing code)

1. **Visual source of truth (pixels):** `docs/ei/design/mocks/app-complete.html`
   — the interactive complete-app mock, variant 2 (obsidian / cream / pink).
   Open it in a browser: the dock switches tabs, the gear opens Settings and
   its internal views, the splash auto-fades. `docs/ei/design/mocks/spark-redesign-2.html`
   is the single-screen companion with the numbered decision callouts.
   **Match the mock's look, spacing, and copy. Do not restyle it.**
2. **Behavioural source of truth (truth):** `docs/ei/atlas/` — read
   `ATLAS_FULL.md` first, especially `02_SCREENS/` (all 22 screen files),
   `05_MESSAGES.md` (every user-facing string + calmer rewrites),
   `07_DESIGN_CONSTRAINTS.md` (hard rules), `03_COMPONENTS.md` (all 71
   `data-testid`s and control classes), and `PASTE_TO_CLAUDE.md` (the ten
   owner decisions this design implements).
3. The redesign changes **presentation only**. Every safety behaviour in the
   atlas is preserved (§6).

## 1. Brand

- Name is always lowercase, written **"e"i** — the letter *e* wrapped in
  straight double quotes, then *i*: `"e"i`. In the app wordmark the two quote
  marks render in pink (`--pink`) and the letters in foreground colour, serif
  italic. In plain text (status bar, copy, strings) it is the literal
  characters `"e"i`.
- Tagline: `evolving intelligence` — serif italic, never uppercase.

## 2. Design tokens (replace the current palette wholesale)

Ship as CSS custom properties; no component may hardcode a hex. All text pairs
below are ≥ 4.5:1 on their surface — keep them that way (verify mechanically, §8).

```css
:root{
  --bg:#070708;          /* page / splash */
  --screen:#0e0e10;      /* app background */
  --surface:#161619;     /* cards, sheets */
  --surface-2:#1e1e22;   /* inputs, active fills, wells */
  --line:#28282e;        /* hairlines, borders */
  --fg:#f0ede4;          /* warm off-white text */
  --muted:#aaa69d;       /* secondary text */
  --faint:#8a867f;       /* meta, kickers, disabled — AA on screen AND surface */
  --cream:#ecd9a0;       /* PRIMARY accent: primary buttons, active
                            states, pass states, plan title, ok dot */
  --cream-ink:#191307;   /* text on cream fill */
  --cream-dim:#cbb878;   /* cream on dark surfaces (paths, bold feed items) */
  --pink:#f0a8c0;        /* SECONDARY voice: citations, mic, memory chip,
                            status-awaiting, risk highlights, links */
  --pink-deep:#e88ba4;   /* danger-adjacent pink: fail states, destructive
                            buttons, failed dots — calm, never raw red */
  --add-bg:rgba(236,217,160,.09);   /* diff added lines */
  --del-bg:rgba(240,168,192,.10);   /* diff removed lines */
  --cream-soft-bg:#ecd9a00d;        /* success tint (status.ok), 5% — AA with cream text */
}
```

Semantic rule: **every** colour derives from this family. Success = cream,
attention/awaiting = pink, destructive/failure = pink-deep. There is no green
and no red anywhere. Unknown/absent = faint + the word "unknown", never a guess.

Fill vs text: accent fills (primary buttons, active dock disc, switch knob,
done-dots, status dots) use `--accent-fill` with `--cream-ink` text; accent
*text* (pass labels, segment active, step labels) uses `--cream`. Alpha lines
are tokens too (`--line-pink`, `--line-cream`, `--ring-cream`, `--glow-pink`,
`--line-faint`, …) — no component may hardcode an alpha hex.

Two more themes ship with the redesign — theme switching swaps the token
block only, nothing branches on theme in components:

```css
/* manuscript — light: warm paper, amber accent, rose voice */
[data-theme="manuscript"]{
  --bg:#dcd4c0; --screen:#f6f1e6; --surface:#efe8d7; --surface-2:#e6dcc6; --line:#d8cbaf;
  --fg:#292317; --muted:#665c49; --faint:#6a6250;
  --accent-fill:#c9a349; --cream-ink:#241b06; --cream:#7d5a12; --cream-dim:#6f4f0e;
  --pink:#a34357; --pink-deep:#8f3245;
  --add-bg:rgba(125,90,18,.10); --del-bg:rgba(160,60,80,.09);
  --cream-soft-bg:#7d5a120d;
  --line-pink:#a3435755; --line-pink-soft:#a3435733; --glow-pink:#a343571f;
  --pink-soft-bg:#a343570d; --line-pinkdeep:#8f324555;
  --line-cream:#7d5a1244; --ring-cream:#7d5a1277; --line-faint:#6a625066;
}
/* juniper — dark: green-black, sage-cream accent, apricot voice */
[data-theme="juniper"]{
  --bg:#050a07; --screen:#0c130f; --surface:#131d17; --surface-2:#1a271f; --line:#25352b;
  --fg:#e9efe6; --muted:#a4b1a5; --faint:#7a897e;
  --accent-fill:#cfe3a8; --cream-ink:#182310; --cream:#cfe3a8; --cream-dim:#a9bd80;
  --pink:#e8a87c; --pink-deep:#d98060;
  --add-bg:rgba(207,227,168,.09); --del-bg:rgba(217,128,96,.10);
  --cream-soft-bg:#cfe3a80d;
  --line-pink:#e8a87c55; --line-pink-soft:#e8a87c33; --glow-pink:#e8a87c1f;
  --pink-soft-bg:#e8a87c0d; --line-pinkdeep:#d9806055;
  --line-cream:#cfe3a844; --ring-cream:#cfe3a877; --line-faint:#7a897e55;
}
```

The remaining two theme slots are honestly empty (dashed swatches) until
designed — do not fake them.

Typography (system stacks only — the platform forbids webfonts):
- Display / brand / ei's answers / plan titles / takes / composer text:
  `Georgia, "Times New Roman", serif` — plan title and brand are *italic*.
- UI / body / buttons: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Kickers, chips, model chips, diffs, paths, status strips, stamps, dock labels:
  `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`, uppercase
  kickers at 10px with `letter-spacing:.2em`.

Geometry: spacing scale 4/8/12/16/24/32; **radius 14px for all controls,
20px cards, 24px sheet top corners, 999px pill only for** chips, segments,
dots, icon buttons, swatches, the splash wordmark disc. Control heights:
40 (sm row ops) / 48 (default) / 56 (primary CTA on spark run). Header 56dp,
dock ~64dp + safe-area inset, content one centred column max-width 720px.

## 3. Components (build every state)

From the mock, in order of construction:

1. **Button** — `btn-primary` (cream fill, cream-ink text), `btn-ghost`
   (transparent, line border, muted text — the *safe* default), `btn-danger`
   (pink-deep outline). Heights 40/48; pressed = brightness, focus-visible =
   2px cream ring offset 2, disabled = opacity .5. Destructive actions are
   never cream-filled.
2. **Icon button** — 48×48 hit, pill, line border; memory variant is pink text
   with `#f0a8c044` border and the label `memory ·`.
3. **Chip** — mono 11px pill: citation chips (pink), folder/scope chips
   (cream-dim), capability chips (muted; `unknown` is text, never colour-alone).
4. **Card / kicker / note / status strip** — as in mock; status strip has an
   `ok` variant (cream) and default (pink).
5. **Segmented control** — pill track, active segment `surface-2` fill +
   cream text; serif-italic description line beneath.
6. **Bottom sheet** — existing sheet primitive, restyled: 24px top corners,
   grab bar, sheet title in mono uppercase. Keep the entire behavioural
   contract: backdrop tap dismisses *unless* a destructive confirm is open;
   Escape/system back cancel, never confirm; focus trapped and restored;
   destructive confirm ignores backdrop (show the mock's note line: "This box
   ignores taps outside it — use back or keep it to cancel.").
7. **Switch** — 46×27 pill track; on = cream knob right; used for memory
   consent and the advanced toggle.
8. **Theme swatches** — 40px circles, each a two-tone gradient (theme bg +
   theme accent) so all five are distinguishable in every theme (fixes the
   atlas's "identical teal discs" problem); active = cream ring.
9. **Diff block** — hunk header `@@ path · status @@` in faint 10.5px mono;
   add lines on `--add-bg` with cream `+`; remove on `--del-bg` with
   pink-deep `-`. **A plain-language sentence sits above every diff**
   ("Adds 2 lines to a new file. Nothing is overwritten."), serif italic.
10. **Definition-of-done rows** — dot + label + mono status: pass = cream,
    fail = pink-deep, unverified = faint + the words "not checked yet".
    Unverified is never rendered in cream or any accent.
11. **Feed rows** (activity), **file rows** (icon/name/mono meta/··· op),
    **library cards** (serif letter tile, mono meta line with status dot,
    serif title, italic take, mono tier chip), **model rows** (● default in
    cream), **KV rows**, **record rows**.
12. **Snack/undo** and **progress bar** — keep existing behaviour, restyle to
    tokens; define snack auto-dismiss at 5 s with an Undo chip.
13. **Empty states** — one shared pattern: brand wordmark, serif headline,
    muted serif-italic body, mono chip. The Build tab keeps its honest copy
    verbatim and gains the `planned — not in the current build` tag.

## 4. Screens — map and changes

Keep the atlas's information architecture: 4 dock tabs (files / **spark**
raised cream disc / library / build), Settings as a sheet over any tab,
library panels in-page. Changes per screen:

| Screen (atlas file) | Change |
|---|---|
| splash (`main.ts`) | ≤ 400 ms hold, **skip on warm relaunch within 24 h** (owner decision 10); "tap to skip" hint; keep wordmark + tagline lockup |
| chrome (`shell.ts`) | **render the screen title** in the header (mono uppercase, e.g. `spark`) — today `shell.ts:41` renders empty; wordmark `"e"i`; memory chip in header on every screen; model chip kept |
| spark (`spark.ts`) | **The run is a vertical rail** — the run's phases render as a timeline: asked → answered → planned → write gate → verified, a 2px line on the left with nodes (cream ✓ for completed, pink ring for the active gate, faint dot for pending; pending cards dimmed to 55%). Run header above the rail: mono `run N · mode · time` + pink state chip ("1 change awaiting review — nothing applied yet" folds into it). The plan node carries the "you approved · 09:33" cream tag; the **write-gate node is the visual centrepiece** with the plain-language diff and the approve/reject actions. Task text is quoted back as a serif-italic line in the "asked" node (task text is stripped on save — quote only within the live run). Keep: **activity-feed panel** at top (decision 1 — not a 5th dock tab), **budget line** under mode segments (decision 4), **mic button** in composer (decision 8, input only), risk sentence on the plan card (decision 6), skeptic strip dashed + `planned` tag (decision 7), mode segments + serif-italic description |
| files (`files.ts`) | **Workspace header card**: serif-italic folder name, mono meta (kind · access · entry count), breadcrumb pills, action row (new folder / create ei-home / refresh / trash); **""e"i's own folders" grid** — brain/library/traces/trash as 2-column mini-cards with glyph + purpose line (canopy stays a plain row, no special card — decision 2); richer rows with last-modified ("09:30 today"); **preview as a reader card pinned in view**: path, mono meta (size · changed · type), serif body at 15px/1.8, "read-only — changes go through the write gate in spark" note; **trash summary card** with restore/purge… per item; broad-root advice kept as a note, all copy from 05_MESSAGES targets |
| library (`library.ts`) | **Stats line** ("N pages · M folders · K needs attention" — counts derived from real state only); **search as a prominent field** with ⌕ glyph and placeholder "search titles, notes, and page text"; **day-group labels** (today / earlier) in mono micro-caps; **card redesign**: serif letter tile, meta line with status dot + word + citation usage ("cited 09:31") when real, serif title, take as an italic quote with a cream opening quote mark, mono tier chip, pill op row (select / move / delete — delete in pink); **selection bar** with "ask "e"i with these · move · clear"; **failed card** gets a pink left border, the calm reason on the card, and pill actions retry / keep as link only / open original (decision 9 — no in-app reader); **undo snack** pattern (message + pink Undo, 5 s); **save composer card** with clipboard suggestion chip ("save example.org from your clipboard?") + URL input + save; share-intake sheet keeps its behaviour, restyled |
| build (`shell.ts`) | unchanged copy, restyled + `planned` tag |
| settings/providers (`settings.ts`) | new **daily token cap** section (input, `0 = unlimited` default kept, calm refusal copy already in budget.ts), per-provider caps noted on provider detail (decision 4); new **advanced diagnostics switch**, off by default (decision 3); About split into short bullets |
| add provider (`settings.ts`) | guided 3-step header (choose → paste key → validate); preset chips incl. xAI Grok, DeepSeek, Groq, Together, Fireworks, Perplexity, Cohere, Cerebras… with `+ N more` and `custom…`; catalogue picker tagged `planned` |
| provider detail | calm verdict strip replaces the code-dump (`bad-key · 401 · …` → "That key wasn't accepted (401). Check you copied the whole key, then try again." per 05_MESSAGES); budget cap field per provider |
| brain/memory (`brain.ts`) | reachable from the **header memory chip** (decision 5) and from Settings (copy kept); plain copy: "Memory recording is on", counts line kept in mono; record detail provenance rendered human ("evidence: notes/hello.txt · trace 09:30 today"); delete confirm uses the calm wording ("…It will also leave Project DNA. This can't be undone.") |
| all destructive confirms | unchanged mechanics; restyled only |

**Do not build** the `planned`-tagged items (skeptic engine, catalogue UI,
Build preview, evolution, voice output). Where a planned marker is shown in
the mock, render the label only. Canopy gets **no UI** (decision 2).

## 5. Copy rules (from 05_MESSAGES — non-negotiable)

- Calm, specific, recoverable. Every error names cause + recovery + "nothing
  was sent / changed" when true.
- No codes, ids, or jargon in primary copy (`SECURITY_VIOLATION`, `@@`,
  `lib-0001` spoken as "saved page 1", paths hidden unless advanced).
- Use the "Target" column rewrites verbatim where given; the house-style
  exemplars to keep: rejects, broad-root, drive-disconnected, TLS detail
  paragraph, no-provider hint, Build tab copy.
- App name is `"e"i` everywhere in user-visible strings.

## 6. Never change (safety behaviours — atlas §07)

Per-write approval with visible diffs · plan approval gate · escape-path
blocking · two-step destructive confirms (backdrop-proof, Escape cancels) ·
keys typed once, native Keystore, only last-4 ever shown, never exported ·
consent-off defaults, redaction before recording · budget refusal **before**
sending · "unknown ≠ false" · honest empties over fake function · library
fetch guards (private never fetched, TLS text discarded, 2 MB cap) · workspace
relative-paths-only guard in JS *and* native · trash-before-delete ·
append-only memory with hash-chained snapshots.

## 7. Platform & accessibility

Capacitor WebView, portrait-first, single centred column ≤ 720 px, landscape =
same layout. System fonts only. Works offline except provider/page calls.
48dp targets (40px sm only for in-row ops — flag any others). AA contrast for
every text pair per theme. TalkBack: every icon button labelled, status never
colour-alone, `[lib-NNNN]` chips read as "saved page N", screen titles
rendered. `prefers-reduced-motion`: splash shortens, sheet/press animations
reduced.

## 8. Acceptance checklist (mechanical — the owner checks these)

1. Contrast: run `docs/ei/design/mocks/contrast-check.py` (self-contained, no
   dependencies). It checks every fg/surface pair the UI uses — including
   alpha-composited tints (status strips, diff backgrounds) — per theme.
   Gate: **60/60 pairs ≥ 4.5:1, zero failures, worst pair per theme reported**.
   Extending it is mandatory whenever a token or a new colour usage is added.
2. Every `data-testid` from `03_COMPONENTS.md` still exists (rename map in the
   PR if any change), and every state from the 02_SCREENS template exists per
   screen: first-run, empty, loading, populated, each error, offline,
   permission-denied, busy, success.
3. Grep proves no raw codes reach the UI: `SECURITY_VIOLATION`, `bad-key ·`,
   `body exceeds 2 MB` have calm replacements from 05_MESSAGES.
4. Budget refusal path ends at a real Settings control (decision 4 closed).
5. Splash ≤ 400 ms with skip on warm relaunch; measured, not assumed.
6. Sheets: backdrop-proof confirms verified by the existing G4-style checks.
7. No new surface from §4's "Do not build" list is functional anywhere.

## 9. Build order

tokens/themes → components (+states) → chrome/dock/sheets → spark →
files → library → settings/brain → splash → copy sweep (05_MESSAGES) →
a11y pass → acceptance checklist. Ship as a branch; do not weaken §6 for
convenience — if a constraint conflicts with the mock, the constraint wins
and the deviation is flagged in the PR.
