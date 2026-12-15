# ei feature inventory & gaps (U0 T4) — 2026-12-15

Status vs TRUTH_AUDIT.md. Priority: **must** (Design Program cannot ship
without), **should** (expected by leaders' users), **later** (valuable,
deferrable). Trace: REQUIREMENTS.md #.

## Built (real)

| Feature | Priority | Reason / trace |
|---|---|---|
| BYOK provider presets (4) + custom, native Keystore keys, validation incl. OpenRouter /auth/key | must (extend) | #4/#8; extend to §T3 list |
| Agent run loop: plan → approve → write gate → dry-run/DoD → traces | must | #1/#2 core differentiator |
| Scoped workspace + Files (roots, copy/move/trash, conflict-safe) | must | #2 |
| Library: share intake, SSRF-safe native fetch, 2MB cap, BM25 + citations | must | #2/#6 |
| Brain records (consent, redacted) + DNA + snapshots + inspector UI | must (honest-off remains) | #6; injection stays OFF until owner GO |
| Mock provider + MemoryWorkspace demo mode | must (labelled, twin/release-safe) | #6/D-041: never presented as real |
| Calm classified error/limit messages | must | #5/#6 |

## Mock (present, fake — must not ship as real)

| Feature | Priority | Reason |
|---|---|---|
| Chat brain (MockProvider canned replies) | must replace | Real provider adapter is the #1 gap (T1) |
| Agent-run workspace (MemoryWorkspace) | must replace | Wire real scoped workspace into runs |
| In-memory demo data surfaces | should → seeded deterministic demo mode | D-041 deterministic capture |

## Planned (roadmapped, not built)

| Feature | Priority | Reason / trace |
|---|---|---|
| E5 Build & preview (sandboxed build/preview) | should | Leaders all preview (Bolt/Lovable); ei preview labelled sandbox (#6). USB-hardware carry: existing UNVERIFIED scope stays |
| Real provider chat adapter (all API styles) | **must** | #2/#4; without it every other UI is decoration |
| Evolution engine (Think Tank ≤3 proposers, fitness, rollback) | later | E6; needs injection GO + evals first (#6) |
| Embeddings/hybrid retrieval | later | BM25 proven; hybrid only with measured win (owner scope) |
| Injection / context.v2 enablement | later (owner GO required) | Truthfulness: recorded≠used until GO |
| Extra trust anchors | later (owner GO) | TLS platform limit (D-037) |
| Deterministic capture mode (fixed stamp/clock/data, animations off, demo bars) | **must** | D-041 regression contract replacing masks |

## Candidates (owner-listed + research-derived)

| Candidate | Priority | Reason / trace |
|---|---|---|
| Agent roles/crew with skeptic reviewer | should | Grok Bot chief-of-staff + specialist pattern; ei: builder + skeptic reviewer role with veto-visible dissent (#1/#6) |
| Budget governor with native hard caps | **must** | Leaders meter everything (Manus/Replit/Bolt); BYOK honesty (#6): estimates labelled, caps enforced natively, calm warnings (#5) |
| "What ei did" activity feed with undo | **must** | Cline checkpoints/Lovable versions pattern; trust + req #6; builds on traces/trash |
| Published risk tiers (what needs approval vs auto) | **must** | Plan-approve pattern (Cursor/Replit/Cline); publish tiers in UI copy (#6) |
| Overnight evolution (scheduled, budgeted, reviewable) | should | Manus Automations + evolution roadmap; gated by budgets + morning review queue (#1/#5) |
| Evolving model routing (fitness-scored routing) | later | Needs real multi-provider traffic + evals; start per-mode defaults (T3e) |
| Seed packets (reproducible demo/capture seeds) | **must** | D-041 deterministic capture depends on them (#1 mechanical quality) |
| Voice input/output | should | Leaders all ship it (req #2 completeness); Android speech APIs, labelled permissions |
| Multi-key management + fallbacks | should | Cherry pattern (T3e); req #4 |
| Local/LAN providers behind labelled exception | should (owner decision) | T3d option 2 recommended; req #4/#8 |
| Scheduled tasks/check-ins | should | ChatGPT Tasks/Manus Automations; ei: reminder-style, on-device |
| Provider catalogue (models.dev snapshot, consented refresh) | should | T3b MIT-verified; date-stamped honesty (#6) |

## Gaps vs FEATURE_MATRIX (top)

1. Real chat adapter + real run workspace (mock today).
2. Provider breadth: 4 presets vs 25+ w/ guided custom + catalogue.
3. Projects-as-containers (instructions/files/memory scoping) — Library
   folders are the seed.
4. Budgets, activity feed/undo, published risk tiers.
5. Voice, scheduled tasks, automations.
6. Deterministic capture + accessibility verification (AA pairs audit,
   TalkBack pass) — mechanical quality per req #1/#7.
7. Evolution/injection remain honestly OFF — UI must say so kindly (#6).
