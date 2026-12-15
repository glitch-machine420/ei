# Screen: Build tab (coming-soon empty state)

- **Name / route / entry / exit:** Build tab, `#/build`
  (`data-testid=build-soon`). Entry: dock **build**. Exit: dock tabs only.
- **Purpose / job:** "Promise the future builder honestly, without faking it."
- **Status:** MOCK-by-design (honest placeholder). Proof: `shell.ts:53-72`
  PLACEHOLDERS.build; walk tapped tab: empty state only; `CAP-build`.
- **Layout today:** Centred empty block: wordmark, H1 "Build is arriving",
  paragraph describing the locked-down preview / honest error view /
  Spark-plan handoff, chip "coming next".
- **Content/data:** marketing copy only (05_MESSAGES verbatim there).
- **Actions:** none on the tab itself. Dock navigation only.
- **States:** Always this state. First-run/populated/error identical.
  Offline/permission identical.
- **Rules/edge:** Truthfulness rule: nothing on this tab may look
  functional. Copy explicitly says so ("Nothing about this tab is faked").
- **Known problems:** A whole dock slot spent on a promise (owner-ratified
  strategy "arrives finished or not at all", D-042); landscape shot shows
  vast empty column (fine, but designer may reallocate when Builder lands).
- **Planned changes:** Full Builder (preview sandbox, build graph, error
  view) — PLANNED, specs `docs/ei/design/specs/BUILDER_SPEC.md`-family
  (see 06_FEATURES placement).
