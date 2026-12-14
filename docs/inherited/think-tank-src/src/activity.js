// Activity row (spec §7.2 A / G20): appears ONLY when tier >= Lens AND the plan
// changed, a concern was added, or a veto was issued. A debate that endorsed the
// plan leaves no trace. Also hosts the Plan-Change Yield metric (Part 10).

export function buildActivityRow({ tier, planChanged = false, concerns = [], vetoes = [], lenses = [], ordersApplied = [] } = {}) {
  if (tier !== 'lens' && tier !== 'convene') return null;
  const hasVeto = vetoes.length > 0;
  const hasConcern = concerns.length > 0;
  if (!planChanged && !hasConcern && !hasVeto) return null;

  const risks = lenses.length;
  const collapsed = hasVeto
    ? `Blocked · checked ${risks} risk${risks === 1 ? '' : 's'}`
    : `Checked ${risks} risk${risks === 1 ? '' : 's'} · changed ${planChanged ? 1 : 0} step${planChanged ? '' : 's'}`;

  const expanded = lenses.map((l) => {
    const claim = l.claim || (l.claims && l.claims[0] && l.claims[0].text) || '';
    return `${l.stance || 'no_opinion'} · ${l.role}: ${String(claim).slice(0, 100)}`;
  });

  return { collapsed, expanded, lenses, ordersApplied, evidenceChips: [] };
}

export function planChangeYield(runs = []) {
  const firings = runs.length;
  let good = 0;
  for (const r of runs) {
    if (r.changedPlan && (r.outcome !== 'failure' || r.vindicated)) good += 1;
  }
  const pcy = firings ? good / firings : 0;
  const muted = firings >= 20 && pcy < 0.15;
  return { firings, good, pcy, muted };
}