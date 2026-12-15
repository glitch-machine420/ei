# Patterns: adopt / avoid (each traced to a source)

Access date for all sources: 2026-12-15. Trace = requirement(s) in
REQUIREMENTS.md the pattern serves.

## Adopt

1. **Composer-adjacent mode+model visibility** — ChatGPT Work/Codex tabs and
   model picker; Cursor mode picker (Shift+Tab). → req 2, 7. ei: composer
   shows active provider/model/mode; switching is two taps max.
2. **Plan card with explicit approval before writes** — Cursor Plan Mode,
   Replit "Start building", Cline Plan→Act. → req 1, 6. ei already has the
   gate; design it as a first-class card with diff preview + risks.
3. **Checkpoints + undo for every applied change** — Cline checkpoints,
   Lovable versions, Manus Branch. → req 1, 6. ei: activity feed with undo
   (T4 candidate) becomes must-have.
4. **Project containers with instructions + files + memory scoping** —
   ChatGPT Projects, NotebookLM notebooks, Perplexity Spaces. → req 2, 3.
   ei: Library folders evolve into projects; per-project instructions.
5. **Hover/click citations that jump to the exact passage** — NotebookLM,
   Perplexity. → req 6. ei: extend Library citations into chat answers.
6. **Preset-first provider setup with fetched model lists + Check** —
   Cherry Studio (60+ presets, Get model list, Check), Chatbox (capability
   flags per model). → req 4. ei: guided flow (T3).
7. **Base-URL escape hatch (`#` fixed-path) + show the exact request path
   that will be called** — Cherry Studio docs. → req 4, 6. Prevents the
   #1 BYOK failure class honestly.
8. **Per-key entries with labels/enable toggles; multiple keys per provider**
   — Cherry Studio key manager. → req 4, 8 (T3e multi-key).
9. **Budget shown before spend; per-mode/per-run budgets** — Manus credits,
   Replit Routines budgets, Bolt tokens. → req 1, 6 (T4 budget governor).
10. **Tokenised colour roles incl. three contrast levels; semantic colours
    derived from one palette** — Material 3 colour system. → req 5, 7.
    ei: harmonised dark palette, error≠raw red, AA-verified pairs.
11. **Respect system appearance; label hierarchy; ≥4.5:1 (7:1 custom small
    text); materials chosen by semantics** — Apple HIG Dark Mode/Materials.
    → req 5, 7.
12. **Honest capability labelling in situ** — ei's own current Spark chips
    ("provider: mock", "workspace: in-memory") + leaders' wrapped errors.
    → req 6. Keep everywhere; never demo-data-as-real (D-041).
13. **Preview-before-publish separation** — Lovable preview vs published
    snapshot; Bolt live preview. → req 1, 6. ei analogue: E5 preview must
    be labelled sandbox until published/shipped deliberately.
14. **Feature manifest/registry with mandatory states template** —
    synthesis of Manus Skills/Projects + leaders' container model.
    → req 3. (ei-original; T4 defines the template.)

## Avoid

1. **Public-endpoint validation theatre** — OpenRouter /models 200≠valid
   (ei R1 lesson). → req 6. Always authenticated zero-cost probes (T3).
2. **Silent capability failure** — unsupported tools/models failing at send
   time (Cherry custom-model pitfalls in secondary guides). → req 4:
   mark unsupported capabilities in the picker, never fail silently.
3. **App-only appearance settings fighting the system** — Apple HIG warns
   explicitly. → req 7. Follow system dark; offer contrast levels instead.
4. **Credit/token opacity** — complaints pattern across ChatGPT/Manus/Bolt
   *(general knowledge)*. → req 6. Show estimates before runs.
5. **Raw vendor error strings as UI** — BYOK clients leak provider errors;
   ei's classified calm messages (built) are the bar. → req 5.
6. **Mode/context amnesia on switch** — Cursor per-mode fresh context
   surprises users. → req 1. ei: switching preserves task context visibly.
7. **Sync confusion across tabs/surfaces** — ChatGPT Chat/Work/Codex merge
   questions in sources. → req 2. ei: one container model, clear labelling.
8. **Bundling unlicensed data/logos** — models.dev feasibility is gated on
   licence verification (T3b). → req 8/legal. Verify before bundling.
9. **Cleartext local servers by default** — conflicts ei's no-cleartext
   release rule. → req 8. Local/LAN needs an explicit, labelled exception
   design (T3d), never silent weakening.
10. **Big-bang settings pages** — leaders bury providers in deep settings;
    BYOK clients win by making providers top-level. → req 4. ei: Providers
    as its own destination, guided.
