// Stats data layer (spec §7.2 C / Part 10): the four owner-facing numbers,
// computed deterministically from recorded events only. No agent self-assessment.

function outcomeOf(e) {
  try {
    return JSON.parse(e.payload || '{}').outcome;
  } catch {
    return undefined;
  }
}

export function computeStats(store) {
  const events = store.getEvents();
  const signals = store._t('tt_owner_signal');

  const rollbacks = signals.filter((s) => s.kind === 'rollback').length;
  const interruptions = signals.filter((s) => s.kind === 'interruption').length;

  const seenFailure = new Map();
  let repeatMistakes = 0;
  for (const e of events) {
    if (e.kind !== 'completion' || outcomeOf(e) !== 'failure') continue;
    const seen = seenFailure.get(e.sig_hash) || 0;
    if (seen > 0) repeatMistakes += 1;
    seenFailure.set(e.sig_hash, seen + 1);
  }

  const budget = store._t('tt_budget_ledger');
  const extraCost = budget.reduce((a, r) => a + (r.tokens_in || 0) + (r.tokens_out || 0), 0);

  return { repeatMistakes, interruptions, rollbacks, extraCost };
}