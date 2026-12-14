// Outcome Labeler (spec §6.6). Ground truth first: a task's outcome is computed
// from signals (tests, diffs, rollbacks, owner actions), never the agent's
// opinion. The label settles after a 24h window; strong negatives file a
// provisional case immediately.

export const SIGNAL_WEIGHTS = Object.freeze({
  rollback: -3,
  owner_commit: -2,
  test_fail: -2,
  approval_rejected: -2,
  self_revert: -1,
  approval_granted: 1,
  test_pass: 2,
  owner_thumbs_up: 3,
  owner_thumbs_down: -3,
  no_reaction: 0.5,
});

const STRONG_POSITIVE = new Set(['test_pass', 'owner_thumbs_up', 'owner_keep']);
const STRONG_NEGATIVE = new Set(['rollback', 'test_fail', 'approval_rejected', 'owner_thumbs_down']);

export function labelOutcome({ signals = [], now = 0, taskStartMs = 0, windowMs = 24 * 3600 * 1000, final = false } = {}) {
  let score = 0;
  let strongPositive = false;
  const tags = [];
  for (const s of signals) {
    switch (s.type) {
      case 'test_pass':
        if (s.covers) {
          score += SIGNAL_WEIGHTS.test_pass;
          strongPositive = true;
        }
        break;
      case 'owner_keep':
        score += 3;
        strongPositive = true;
        break;
      case 'owner_commit':
        score += SIGNAL_WEIGHTS.owner_commit;
        tags.push(s.testsPass ? 'taste' : 'error');
        break;
      case 'owner_thumbs_up':
        score += SIGNAL_WEIGHTS.owner_thumbs_up;
        strongPositive = true;
        break;
      case 'owner_thumbs_down':
        score += SIGNAL_WEIGHTS.owner_thumbs_down;
        break;
      case 'test_fail':
        score += SIGNAL_WEIGHTS.test_fail;
        break;
      case 'approval_granted':
        score += SIGNAL_WEIGHTS.approval_granted;
        break;
      case 'approval_rejected':
        score += SIGNAL_WEIGHTS.approval_rejected;
        break;
      case 'self_revert':
        score += SIGNAL_WEIGHTS.self_revert;
        break;
      case 'rollback':
        score += SIGNAL_WEIGHTS.rollback;
        break;
      case 'no_reaction':
        score += SIGNAL_WEIGHTS.no_reaction;
        break;
      default:
        break;
    }
  }

  let label;
  if (score >= 2 && strongPositive) label = 'success_verified';
  else if (score >= 2) label = 'success_unverified';
  else if (score <= -2) label = 'failure';
  else label = 'neutral';

  const settled = final || now - taskStartMs >= windowMs;
  const hasStrongNeg = signals.some((s) => STRONG_NEGATIVE.has(s.type));
  const provisional = !settled && hasStrongNeg;

  return { score, label, strongPositive, tags, settled, provisional };
}

export function shouldFileCase(outcome, { ownerCorrection = false, lensChangedPlan = false, changeValidated = false } = {}) {
  if (!outcome) return false;
  if (outcome.label === 'failure') return true;
  if (ownerCorrection) return true;
  if ((outcome.label === 'success_verified' || outcome.label === 'success_unverified') && lensChangedPlan && changeValidated) return true;
  return false;
}

export function vindicateDissent(_dissent, outcome) {
  if (!outcome) return null;
  if (outcome.label === 'failure') return 'vindicated';
  if (outcome.label === 'success_verified') return 'refuted';
  return null;
}