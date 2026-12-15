# Resume prompt — ei relook (RL track), written 2026-12-15 (context stop)

You are continuing "ei" in /home/prp/Downloads/ei at HEAD 6d9d9b4 + report
commit. UI/UX program is NOT signed off — OWNER-PASS WITHDRAWN (D-043, only
the exact line "OWNER-PASS UI" counts). Read docs/design/REPORT_UI_UX.md,
docs/ei/design/{REQUIREMENTS,RESEARCH,PATTERNS,FEATURE_MATRIX,UX_AUDIT_OLD}.md,
docs/ei/DECISIONS.md (D-043), docs/ei/STANDING_RULES.md; obey standing rules.
Ledger ids: RL-NNN (RL-000 done). Record model/context in ledger first.
No paid model calls. Keep engineering gains (tokens, sheet primitive, store
subscriptions, capture protocol, pixel-diff tool, theme engine, lints, AA).

Taste anchors: owner will answer next message (2-3 loved apps, 2 disliked,
what feels wrong). Record verbatim into DECISIONS.md (D-044) before L2.
If still absent, ask ONE batched question, then stop.

L0 EVIDENCE (first, before any critique): capture every screen+state portrait
AND landscape under the seeded deterministic protocol into
docs/ei/design/relook/before/ with index.md (state, theme=nightshift,
orientation, sha256, capture script used). Reuse: scripts/checks/g3-seeded-*.js,
seeded session/library scripts in /tmp/g2cap (may need regen), run-set3 pattern
(foreground-force am start). States: spark (populated/busy/error/first-run),
library list/detail/empty, files list/no-root/warning, build, settings open,
destructive confirm, brain, splash.

L1 CRITIQUE -> docs/ei/design/relook/CRITIQUE.md: test hypotheses (1) concept
choice too narrow (2) system Georgia/mono reads default/dated (3) mono chrome
= developer tool feel (4) hierarchy/density/rhythm (5) icon quality (6) empty/
first-run/copy tone (7) delight/motion/illustration (8) layout problems a skin
cannot fix. Screenshot crop per claim (from L0). >=15 defects marked objective/
taste. Compare vs PATTERNS.md + leading assistants. Re-verify F1-F10 (old audit
attachment arrived EMPTY at U0 — see docs/ei/design/UX_AUDIT_OLD.md; owner may
re-paste; else mark UNVERIFIABLE and audit capabilities afresh).

L2 LOOK LAB: Settings > Appearance > "Looks": >=5 looks via tokens+CSS only,
NO markup change, nightshift unchanged + Soft Dark / Calm Paper / Graphite
Studio / Ink and Serif. Each: palette (harmonised, soft, never alarming),
type pairing (bundled OFL fonts as subset woff2: Inter/Geist/DM Sans/Manrope/
Newsreader/JetBrains Mono — verify licences, note in About), radius, density,
elevation, icon style (ONE OFL set e.g. Lucide/Phosphor tree-shaken inline SVG),
motion personality, empty-state tone. All text x all backgrounds AA per look
(computed table per look in docs/ei/design/relook/LOOKS.md); reduced motion
honoured; APK growth reported. Switch instantly, persist. No proprietary copying.

L3 FEEDBACK: Appearance "Look feedback" sheet: tap tags (too techy/too plain/
cramped/cheap fonts/colours/layout/love it), 1-5 rating, optional note,
"Copy summary" -> clipboard compact text. Local only.

L4 PROOF: pixel-diff nightshift vs L0 (must be unchanged); capture every screen
in every look into docs/ei/design/relook/looks/; suite green; install, device
verify; STOP with ONE batched message (owner steps + "try the looks for a day
and paste the Copy summary"). Update PROGRESS honestly; commit+push; write
PASTE_TO_CLAUDE.md (top-10 critique, look list+intents, owner questions).

L5 STRUCTURE PASS only after owner chooses + says "GO STRUCTURE": plan first
(open F1-F10 + skin-unfixable items: composer position/sticky bottom composer,
tappable Library cards + detail, single undo model, memory capture path,
settings sections, system-back handling); markup only via UI contract, one
item per commit, tests first, goldens in chosen look only.

Out of scope: E5+ engine, injection/context.v2, provider-system changes,
building chosen look before owner chooses. Halt on first failure; context
protocol on low context.
