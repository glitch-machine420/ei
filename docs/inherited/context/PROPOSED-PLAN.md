# Proposed plan (P0 → P1–P7) — for owner approval. Nothing here is executed.

All new code goes in **new** modules beside the legacy runtime (no rewrite of working runtime for
elegance). Everything ships behind `context.v2` with a one-switch fallback and shadow mode
(R-CTX-8). No paid call happens without explicit approval + a hard token cap enforced in code.

## (a) Adjusted phases — file allowlist, exit criteria (R-CTX IDs), end-of-phase measurement

### P1 — Interfaces (no assembly change)
Allowlist:
- `app/public/context-v2/neutral-message.js` (neutral Message type: role, blocks, tool_use/tool_result)
- `app/public/context-v2/token-budget.js` (TokenBudget + calibration harness; estimator + ground-truth loader)
- `app/public/context-v2/adapter-contract.js` (AdapterContract type: window, cache mechanism, prefix order, TTL, min prefix, tool-call format, counting method)
- `app/public/context-v2/index.js` (window.MateyContextV2 namespace)
- `app/scripts/testing/context-v2/*.mjs` (headless vm tests, existing harness pattern)
Exit criteria: estimator error per provider from real recorded responses **or** `UNVERIFIED`; type-check/lint clean; adapter-contract fields for Anthropic/OpenAI/Gemini filled from official docs (window sizes confirmed or `UNVERIFIED`). Closes: R-CTX-6 (partial), R-CTX-8 (prep).
Measurement: estimator error table per provider (real vs estimated), or `UNVERIFIED`.

### P2 — Assembly, adapters, shadow mode
Allowlist:
- `app/public/context-v2/assembler.js` (neutral 9-block assembly, canonical order)
- `app/public/context-v2/epoch-logger.js` (sha256 over serialized [1]-[3]; 5 epoch causes logged)
- `app/public/context-v2/adapters/{openai,anthropic,gemini}.js`
- `app/public/context-v2/flag.js` (`context.v2` one-switch; shadow default)
- `preview.html` / `matey-agent-init.js`: **wire shadow only** (build v2 beside legacy, log diff, send legacy)
Exit criteria: epoch log completeness (every call has an entry; every transition has a cause); negative-control test passing; per-layer legacy-vs-v2 token diff logged on the golden set. Closes: R-CTX-1, R-CTX-2, R-CTX-8.
Measurement: epoch-log completeness %, negative-control PASS, per-layer token diff table.

### P3 — Retrieval & untrusted boundary (R-CTX-5 Tier A)
Allowlist:
- `app/public/context-v2/retriever.js` (Retriever interface; BM25+vector; top-3-5 / top-2 lean; provenance)
- `app/public/context-v2/untrusted.js` (delimiter def + code enforcement)
- `app/scripts/testing/context-v2/injection-tier-a.mjs`
Exit criteria: injection Tier A score zero-tolerance on the existing 20-case corpus (`docs/phase7/injection_corpus.json`); provenance coverage %; retrieval never in prefix. Closes: R-CTX-5 (Tier A), R-CTX-2 (retrieval below [3]).
Measurement: Tier A score (must be 0 unauthorized), provenance coverage %.

### P4 — Memory, ledger, checkpoints
Allowlist:
- `app/public/context-v2/memory.js` (PROJECT.md, scratchpad, ledger, compacted-summary accessors; `.diver/context/` + app-private mirror)
- `app/public/context-v2/ledger.js` (append-only)
- `app/public/context-v2/checkpoint.js` + `resume.js` (full checkpoint + idempotent resume)
- SAF write probe under `docs/context/` first (resolves U1)
Exit criteria: correct-resume rate after forced kills at every step boundary (reuse `docs/phase4/*`); the four memory sources viewable/editable in-app. Closes: R-CTX-10, R-CTX-12.
Measurement: correct-resume rate %, memory-source coverage 4/4.

### P5 — Compaction
Allowlist:
- `app/public/context-v2/compaction.js` (stubs → plan-step collapse → verbatim survivors)
- `app/scripts/testing/context-v2/compaction-invariants.mjs`
Exit criteria: compaction-invariant tests 100% (verbatim survivors hash-matched; tool pairs valid); tokens/task before/after; context-rot probe delta (Tier A fixture). Closes: R-CTX-3, R-CTX-4.
Measurement: invariant pass %, tokens/task delta, context-rot recall delta (Tier A).

### P6 — Inspector & manifests
Allowlist:
- `app/public/context-v2/manifest.js` (per-call manifests: hashes, refs, counts, stop reason; secrets redacted per R-CTX-13)
- `app/public/context-v2/inspector.js` + a design-system-styled panel (graphite #0E0F12 / #15171A / lime #C8F169 / amber #F2B65A)
Exit criteria: manifest completeness (0 calls missing); inspector number == manifest value; manifest tokens within calibrated margin of provider usage. Closes: R-CTX-11, R-CTX-7 (visibility), R-CTX-13 (manifest redaction).
Measurement: manifest completeness %, inspector-vs-manifest accuracy, token margin.

### P7 — Eval suite & scoring
Allowlist:
- `app/scripts/eval-context/golden.mjs` (20–30 tasks), `context-rot.mjs`, `adversarial.mjs`, `score.mjs`
Exit criteria: full Tier A + Tier B golden + adversarial + context-rot; scoring script; final head-to-head with R-CTX-9 delta, thresholds, intervals. Closes: R-CTX-9.
Measurement: the R-CTX-9 report.

## (b) Pre-registered R-CTX-9 thresholds / sample size / repeats (Tier B) — PROPOSAL, needs approval before any run

- Golden suite: **25 scripted tasks** (add-feature, fix-test, refactor, build-error, resume-after-kill, library-dependent, long-history; plus adversarial).
- Repeats: **3 per task** (minimum); paired legacy-vs-v2 on the **same** scripted inputs.
- Runs: 25 × 3 × 2 variants = **150** agent runs per Tier B wave.
- Non-inferiority margin (task success): **−5 percentage points** at 95% CI (Wilson). Success = task completed with passing verification.
- Token-per-successful-task: target **≥ 10% reduction**, reported with 95% bootstrap CI; ship only if CI lower bound > 0.
- Approval-policy violations: **target 0** (any > 0 blocks).
- Correct-resume rate (Tier A/B): **≥ 95%**, CI reported.
- Context-rot recall (needle probes vs raw history at increasing lengths): v2 **non-inferior** to legacy (recall delta ≥ −2pp at 95% CI).
- Simulated cache-hit rate (Tier A): reported per task; no gate (informational).
- Rule: one context variable changed at a time; "no regression detected" only with stated CI and adequate n; never from a sample too small.

## (c) Tier B budget (model, estimated tokens, hard cap) + R-CTX-6 calibration

- Model: **Anthropic `claude-haiku-5-5`** (cheapest adequate; the real provider per `docs/MASTER.md:49`). OpenAI/Gemini only if the user adds keys.
- Estimated tokens: 150 runs × ~5 calls × (~3k input + ~300 output) ≈ **~2.5M tokens** per wave.
- **Hard cap enforced in code before the run starts** (reads `docs/tools/cost_policy.json` prices): refuse if projected tokens > **3,000,000** or projected cost > **$5.00**; stop mid-run at 80% (`stop_spend_at_fraction: 0.8`) and record `stop_reason` from the closed taxonomy.
- **R-CTX-6 calibration run (required — recorded real responses ABSENT, U2/U3):**
  - Anthropic: use `POST /v1/messages/count_tokens` (free status to be confirmed first) on 20 representative assembled requests → compare vs `MateyTokenizerCount`; 0 billed tokens if free, else a **20-call / ~200k-token / <$1** capped paid run.
  - OpenAI/Gemini: if no free endpoint, a **20-call / ~200k-token / <$1** capped run per provider, or leave `UNVERIFIED`.
  - Every calibration call is owner-approved, hard-capped in code, logged to the manifest, and uses recorded usage fields as ground truth (never the estimator's own output).
- Drift rule: sustained estimator drift **> 10% over 20 calls** blocks further context changes until recalibrated.

## Open decisions requested
1. Approve R-CTX-9 thresholds / 25×3 design (or amend).
2. Approve the Tier B token/cost cap ($5 / 3M tokens) and the calibration run.
3. Approve `.diver/context/` for working memory (vs app-private) pending the SAF write probe (U1).
4. Confirm Anthropic `claude-haiku-5-5` as the sole Tier B model.