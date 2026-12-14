// Budget attribution (spec §6.10): attribution ONLY. Caps come from existing
// telemetry (window.SDTelemetry); this ledger never counts tokens itself.

export const BUDGET_CATEGORIES = ['reflex', 'lens', 'convene', 'case', 'scout', 'inject'];

export class BudgetLedger {
  constructor() {
    this.rows = [];
  }

  record(row) {
    this.rows.push({ ts_ms: 0, ...row });
  }

  byCategory() {
    const m = {};
    for (const r of this.rows) m[r.category] = (m[r.category] || 0) + 1;
    return m;
  }

  total() {
    return this.rows.reduce(
      (a, r) => ({ tokens_in: a.tokens_in + (r.tokens_in || 0), tokens_out: a.tokens_out + (r.tokens_out || 0) }),
      { tokens_in: 0, tokens_out: 0 },
    );
  }
}