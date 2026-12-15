# U0 digest (paste to reviewer) — two pages

Gate: gate-u0 (documents only, no UI code). Design Program discovery complete:
REQUIREMENTS, TRUTH_AUDIT, RESEARCH, FEATURE_MATRIX, PATTERNS,
PROVIDERS_RESEARCH, FEATURES. D0 closed (D-041: R5/R6 cancelled, weight moved).

## Ten most important findings
1. Chat/agent runs are demo-grade in EVERY build: Spark always uses
   MockProvider (spark.ts:275) on a MemoryWorkspace (spark.ts:21). The run
   loop is real; the brain and workspace are fake. Honestly labelled today.
2. No real provider chat sender exists: requests.ts only builds shapes.
   Zero paid calls have ever been made; real-key happy path is unit-proven
   only (needs a secret to prove on device — see Q5).
3. Provider validation is real and now honest (OpenRouter via /auth/key, R1);
   presets are only 4+custom vs the 25+ the brief demands.
4. The old UX audit attachment arrived EMPTY: F1–F10 unverifiable verbatim;
   capability truth audited from source instead (TRUTH_AUDIT.md).
5. Design-baseline is compromised evidence: settings.png captured Home
   (sheet never opened) and the build was `ba32d5a+dirty` (uncommitted token
   CSS — tracked source, not generated files; REMOTE_AND_STAMP.md).
6. Leaders converge: plan card → approval → streaming diffs → checkpoints/
   undo → deliverable; budgets stated before spend; composer carries
   mode+model. ei already has the approval gate; missing budgets/undo/feed.
7. Grok Bot (teammates, own computer, proactive, shared Team Bots) and Manus
   (sandbox computer, Wide Research, Automations, Cue) are real and set the
   agent-UX bar for 2026. Meta Muse + Claude background agents UNVERIFIED.
8. BYOK onboarding winners (Cherry Studio, Chatbox): preset gallery sketch,
   fetch-models, per-model capability flags, a Check button, `#` fixed-path
   escape, multi-key entries. Unsupported capabilities must be marked.
9. models.dev: 330 providers, schema verified live, **MIT** licence —
   bundling a dated snapshot is feasible; vendor logos are NOT covered by
   MIT (use token-tinted generic marks). Consented refresh optional.
10. Memory injection/context.v2 remain OFF by design; evolution not built.
    New UI must present recording honestly ("recorded, not yet used").

## Feature gaps (must-haves first)
Real provider adapter(s) + real run workspace · guided provider setup (25+
presets + custom + catalogue) · project containers (instructions/files/
memory scoping) · budget governor (native hard caps, labelled estimates) ·
"what ei did" feed with undo · published risk tiers · seed packets +
deterministic capture mode · voice · scheduled tasks · local/LAN behind a
labelled exception (Q1). Shoulds/laters in FEATURES.md.

## Provider findings
30 providers tabled (PROVIDERS_RESEARCH.md): 4 LIVE-verified probes
(OpenAI/Anthropic/Gemini/OpenRouter — OpenRouter MUST use /auth/key);
Perplexity has no zero-cost probe (mark unsupported); Voyage is
embeddings-only; Azure/Cloudflare need guided extra fields. Majority are
OpenAI-compatible → one prober family + Anthropic/Gemini/Responses variants.

## Questions for the owner (recommendations inline)
Q1. Local/LAN cleartext: approve labelled per-provider exception (visible
warning chip, revocable) over global block? **Recommend: yes (T3d option 2).**
Q2. Bundle models.dev MIT snapshot (dated, generic marks, refresh off by
default)? **Recommend: yes.**
Q3. Release builds: remove the mock brain path entirely (honest empty state
without a provider) vs keep labelled demo mode? **Recommend: remove from
release; demo stays twin-only (D-041).**
Q4. Remote `main` stub: execute the rename proposal (archive stub, default
branch → phase/d0-foundation)? **Recommend: yes, when convenient.**
Q5. Device happy-path proof needs a real key (secret): supply one for a
one-time validation, or accept unit proof? **Recommend: supply a disposable
low-limit key if available; otherwise accept unit proof + mark UNVERIFIED.**
Q6. Confirm T4 priorities: crew+skeptic, overnight evolution, voice as
"should" (after musts)? **Recommend: yes.**
Q7. Next stage = owner mockups from this digest (no code until approved,
per D-041)? **Recommend: yes — U1 is mockups only.**
Q8. Old UX audit: re-paste it so F1–F10 can be verified verbatim?
**Recommend: yes if it still exists; otherwise TRUTH_AUDIT stands.**
