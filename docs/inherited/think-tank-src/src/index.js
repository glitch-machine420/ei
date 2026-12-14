// Public surface of the isolated Think Tank core (P0).

export { SystemClock, FakeClock } from './clock.js';
export {
  fnv1a32,
  buildSignature,
  normalizeSignature,
  sigHash,
  matchLevel,
  KINDS,
  TOOLS,
  FAMILIES,
  PHASES,
} from './signature.js';
export { looksSecret, redactSecrets, redactDeep, SECRET_PATTERNS } from './redaction.js';
export { InMemoryStore } from './store.js';
export { MIGRATIONS, LATEST_VERSION, migrateUp, migrateDown } from './migrations.js';
export { EventRecorder, capPayload, countTokens, TOOL_TOKEN_LIMIT } from './recorder.js';
export { createNoopHooks, THINK_TANK_FLAGS, EMPTY_HOOK_RESULT, isEnabled } from './hooks.js';
export { ScriptedProvider } from './harness/scripted-provider.js';
export { FakeRepo } from './harness/fake-repo.js';
export { SimOwner } from './harness/sim-owner.js';
export { TraceRecorder, TraceReplayer, routeTier } from './harness/trace.js';
export { runReflex, resolveVerdict, tokenizeShell } from './reflex.js';
export { scoreRisk, tierFor, RISK_TIERS } from './router.js';
export { OrdersLedger, DoctrineLint, packCoreOrders, CORE_ORDERS_TOKEN_CAP, OWNER_FORBID_RESERVE } from './orders.js';
export { buildApprovalRequest, validateApprovalRequest, APPROVAL_ACTIONS } from './approval-contract.js';
export { InterruptionBudget } from './interruption.js';
export { BudgetLedger, BUDGET_CATEGORIES } from './budget.js';
export { createSettings, reviewLevelShift, REVIEW_LEVELS, THINK_TANK_SETTINGS } from './flags.js';

// P2 — Outcomes, Cases, Skeptic, Reconciler, activity row.
export { parseHandle, EvidenceResolver, verifyClaims } from './evidence.js';
export { labelOutcome, shouldFileCase, vindicateDissent, SIGNAL_WEIGHTS } from './outcome.js';
export { fileCase, validateCaseDraft, CASE_TEMPLATE_MAX_TOKENS } from './case-filer.js';
export { runLens, validateLensOutput, LENS_ROLES, LENS_STANCES, LENS_OUTPUT_TOKEN_CAP, LENS_PACK_TOKEN_CAP, LENS_TIMEOUT_MS } from './lens.js';
export { reconcile, reviseAndRecheck, precedenceRank } from './reconciler.js';
export { buildActivityRow, planChangeYield } from './activity.js';
export { resolveConflicts, isGenuineOwnerConflict, specificity } from './conflict.js';

// P3 — Doctrine engine + Retrieval.
export { TRUST_RANK, minTrust, canCreateDoctrine, scanUntrusted, fenceUntrusted } from './trust.js';
export { DoctrineEngine, confidence, effectDowngrade, TTL_MS, STATES } from './doctrine.js';
export { mineCandidates } from './mine.js';
export { M_LEVEL, A_AUTH, E_EFFECT, ageFactor, scoreDoctrine, selectCandidates, packInjection, buildRecall, jitHints } from './retrieval.js';
export { safeLookup, SessionNotice } from './failopen.js';

// P4 — Full School + Scout + Hypotheses.
export { BudgetGovernor, ladderState, overheadState } from './budget-governor.js';
export { LensMuter } from './muting.js';
export { Scout, extractPattern } from './scout.js';
export { HypothesisQueue, MAX_SCRIPTED_TOKENS } from './hypothesis.js';
export { buildCaseView } from './case-view.js';
export { computeStats } from './stats.js';
export { convene } from './convene.js';

// P5 — Evals + Portability.
export { buildMatrix, INVARIANTS } from './invariant-matrix.js';
export { exportAll, importAll, forgetDoctrine, forgetEverything, forgetCascadeCheck } from './portability.js';
export { runRetention, runIdleJobs } from './retention.js';
export { runEval } from './eval.js';
export { runGate } from './gate.js';