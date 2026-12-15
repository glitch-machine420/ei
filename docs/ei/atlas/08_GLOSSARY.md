# 08 — Glossary (every term a designer will meet)

Plain definitions; "UI reads as…" notes where the app's wording differs.

- **Activity feed** — PLANNED "what ei did" log with undo. Not built.
- **Advanced chips** — Small status labels (provider/workspace/traces/
  library) gated by an "advanced" flag. Flag exists; toggle UI missing.
- **Ask / Debug / Build (modes)** — Spark's three agent modes. Ask =
  answer only, never writes. Debug/Build = plan + proposed file changes
  behind approvals. (Debug vs Build difference is policy depth; both gated.)
- **Attach / scope** — Library items (or an `@Folder`) included as context
  for a Spark run. Composer shows them as chips.
- **Brain** — ei's memory store (decisions/failures/constraints) + its
  inspector screen inside Settings. "DNA lines" = distilled principles.
- **BYOK** — Bring Your Own Key: owner supplies their provider API key;
  ei has no account/server of its own.
- **Budget governor** — Token caps (daily/task) checked before sending;
  enforced natively. Caps UI missing today.
- **Canopy** — PLANNED memory metaphor (seed→tree) from inherited spec;
  `ei-home/canopy` folder exists, no screen. UNKNOWN product intent.
- **Citation chip `[lib-0001]`** — Tappable reference in an answer to a
  saved Library page; opens it.
- **Composer** — Spark's task text box + attach/scope chips + run button.
- **Consent (two kinds)** — *Brain recording* consent (toggle in Brain
  inspector) vs *traces* consent (no UI; always unset today). Don't merge.
- **Definition of Done (DoD)** — Checklist (plan approved / change applied
  / machine-verified) deciding if a run may be called done. Unproven ≠ pass.
- **Dialect** — Provider wire format: openai-chat, openai-responses,
  anthropic-messages, gemini.
- **Dock** — Bottom 4-tab bar: files / spark / library / build.
- **ei-home** — ei's own subfolder inside the chosen root (brain, canopy,
  library, traces, trash). Created by "create ei-home".
- **Evolution / Think Tank** — PLANNED self-improvement: proposals →
  shadow tests → owner approve → promote/rollback. Engine not built.
- **Folder mention `@Reading`** — Typing @FolderName in Spark composer to
  scope all items in that Library folder.
- **JSONL snapshot** — Backup file format (one JSON object per line,
  hash-chained so tampering is detectable/quarantined).
- **Keystore** — Android's encrypted key vault; provider keys live there,
  outside the web pages.
- **KeyRef / last4** — JS-side pointer to a stored key / its last 4 chars
  ("saved ····wxyz"). The key itself is never accessible to pages.
- **Kind (provider)** — Preset family: OpenAI, Anthropic, Gemini,
  OpenRouter, OpenAI-compatible (custom).
- **Metadata-only** — Library save/failure mode keeping title+domain+take
  with no page text fetched/stored.
- **Mock provider** — Offline fake brain for tests/twin demos; labelled
  "(demo)". Release builds exclude it.
- **Plan / write gate** — Plan card (approve/reject) then per-file diff
  cards (approve & apply/reject). The core safety interaction.
- **Preset** — Built-in provider configuration (base URL + dialect).
- **Project DNA** — Distilled active principles from Brain decisions,
  shown as a count; intended as memory core (not yet injected).
- **Provenance** — A record's evidence trail: trace ids + typed refs
  (`file:path#Lx`, `test:id`, `commit:sha`…).
- **Quarantined (snapshot line)** — A tampered/unreadable backup line that
  import skips while loading the good prefix.
- **Risk tiers** — PLANNED published policy: which actions need approval
  vs run automatically. Today: all writes need approval.
- **Root (workspace root)** — The one folder (via Android picker) ei may
  read/write; "broad root" = a wide folder like Documents.
- **Run snapshot** — Copy of workspace text loaded at run start (≤256 KB);
  approved diffs flush back afterwards.
- **Skeptic reviewer / crew** — PLANNED multi-agent roles: builder +
  reviewer with visible veto/dissent. Not built.
- **Sheet** — Bottom modal overlay (settings, menus, confirms) with
  backdrop/Escape/back dismissal; destructive confirms are backdrop-proof.
- **Snapshot (run/workspace)** — see Run snapshot; distinct from JSONL
  *snapshot exports* (backup files).
- **Take** — The owner's one-line note on a saved page ("my take on this").
  Never used as the item's title.
- **Tier (Library)** — Source-trust rating Primary/Established/Social/
  Unrated, set per domain. "NO RATING YET" = Unrated display.
- **TLS chain untrusted** — Page's certificate chain not trusted by the
  phone (platform limit); ei keeps link+take, discards text, says why.
- **Twin build** — Test/debug build (`.test` package) with mock provider
  and debug hooks; release build excludes both. Screenshots are twin.
- **Verification tier / capability source** (catalogue) — How much ei
  trusts preset facts (fixture/docs/unverified) vs where a capability
  claim came from (api/registry/user/unknown). Unknown ≠ false.
- **Workspace** — The seeded in-memory copy the agent works on during a
  run, flushed to the real root on approval.
