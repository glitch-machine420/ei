// Convene orchestration (spec §6.5): run the selected lenses in parallel, honor
// the budget ladder and lens muting, then reconcile deterministically. No model
// calls beyond the bounded lens calls.

import { runLens } from './lens.js';
import { reconcile } from './reconciler.js';

export async function convene({
  plan,
  roles = ['skeptic', 'conservator'],
  provider,
  resolver,
  reflex,
  budgetState = 'green',
  clock,
  muted = new Set(),
} = {}) {
  const usable = roles.filter((r) => !muted.has(r));
  let selected = usable;
  if (budgetState === 'yellow') selected = usable.slice(0, 2);
  else if (budgetState === 'orange' || budgetState === 'red') selected = [];

  const lensResults = [];
  for (const role of selected) {
    const r = await runLens({ role, pack: JSON.stringify(plan), provider, clock, budgetState });
    lensResults.push({ ...r, role });
  }

  const rec = reconcile({ plan, lensResults, reflex, resolver, budgetState });
  return { convened: selected.length > 0, roles: selected, lensResults, rec };
}