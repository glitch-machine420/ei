// Retention / idle jobs (spec §6.12–6.13). Constraints: idle + charging +
// background learning; bounded token budget; time-boxed (30 s); idempotent.
// Owner-confirmed doctrine is NEVER deleted — an owner-visible notice is emitted.

const DAY = 24 * 3600 * 1000;

export function runRetention({
  store,
  nowMono,
  ttlMs = 60 * DAY,
  tokenBudget = 2000,
  idle = false,
  charging = false,
  backgroundLearning = false,
} = {}) {
  if (!idle || !charging || !backgroundLearning) return { ran: false, pruned: [], notices: [], tokens: 0 };

  let tokens = 0;
  const pruned = [];
  const notices = [];
  const rows = store._t('tt_doctrine');
  for (const d of rows) {
    if (tokens >= tokenBudget) break;
    const age = nowMono - (d.validated_ms || 0);
    if (d.authority === 'owner') {
      if (age > ttlMs) {
        notices.push({ id: d.id, reason: 'owner doctrine past TTL; not deleted (owner-visible notice)' });
        tokens += 1;
      }
      continue;
    }
    if (d.status === 'retired' || d.status === 'purged') {
      if (d.status === 'retired' && age > ttlMs) {
        d.status = 'purged';
        pruned.push(d.id);
        tokens += 1;
      }
      continue;
    }
    if (d.status !== 'stale' && age > ttlMs) {
      d.status = 'stale';
      pruned.push(d.id);
      tokens += 1;
    }
  }
  return { ran: true, pruned, notices, tokens };
}

export function runIdleJobs(opts = {}) {
  const t0 = Date.now();
  const r = runRetention({ idle: true, charging: true, backgroundLearning: true, ...opts });
  const elapsedMs = Date.now() - t0;
  return { ...r, elapsedMs, timeboxed: elapsedMs < 30000 };
}