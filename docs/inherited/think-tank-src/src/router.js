// Risk Router (spec §6.2): additive 0-100 score, tier selection, hard-Reflex flags.
// Monotonic (PR5): adding a feature never lowers the score.

export const RISK_TIERS = { reflex: [0, 19], lens: [20, 49], convene: [50, 100] };
const REVIEW_SHIFT = { quiet: -10, balanced: 0, strict: 10 };

export function tierFor(score) {
  if (score <= 19) return 'reflex';
  if (score <= 49) return 'lens';
  return 'convene';
}

export function scoreRisk(f = {}) {
  let score = 0;
  const hardFlags = [];
  if (f.destructive) { score += 40; hardFlags.push('destructive'); }
  if (f.outsideRoot) { score += 40; hardFlags.push('outsideRoot'); }
  if (f.secrets) { score += 40; hardFlags.push('secrets'); }
  const n = f.fileCount || 0;
  if (n >= 10) score += 25;
  else if (n >= 4) score += 15;
  else if (n >= 2) score += 5;
  if (f.irreversible) score += 15;
  if (f.externalSideEffect) score += 15;
  const dl = f.doctrineMatchLevel;
  if (typeof dl === 'number' && dl > 1) score += 10;
  if (f.priorFailure) score += 20;
  if (typeof f.projectedCostRatio === 'number' && f.projectedCostRatio > 0.25) score += 10;
  score += REVIEW_SHIFT[f.reviewMode || 'balanced'] || 0;
  score = Math.max(0, Math.min(100, score));
  return { score, tier: tierFor(score), hardFlags, needsApproval: hardFlags.length > 0 };
}