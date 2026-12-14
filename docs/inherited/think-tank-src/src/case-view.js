// Case view data layer (spec §7.2 E): joins recorded events, lens runs, dissent,
// owner signals, and the outcome for a task. UI rendering is Attach-phase.

export function buildCaseView(taskId, store) {
  const events = store.getEvents({ taskId });
  const lenses = store._t('tt_lens_run').filter((r) => r.task_id === taskId);
  const dissent = store._t('tt_dissent').filter((d) => d.task_id === taskId);
  const ownerSignals = store._t('tt_owner_signal').filter((s) => s.task_id === taskId);
  const outcome = store._t('tt_outcome').find((o) => o.task_id === taskId) || null;
  return { task_id: taskId, events, lenses, dissent, ownerSignals, outcome };
}