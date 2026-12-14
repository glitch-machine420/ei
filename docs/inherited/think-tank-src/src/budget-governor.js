// Budget governor (spec §6.10): ladder states + overhead warn/tighten. Attribution
// only — caps come from existing telemetry; this never builds a second counter.

import { BudgetLedger } from './budget.js';

export function ladderState(ratio) {
  if (ratio < 0.5) return 'green';
  if (ratio < 0.7) return 'yellow';
  if (ratio < 0.9) return 'orange';
  return 'red';
}

export function overheadState(ratio) {
  if (ratio >= 0.15) return { level: 'tighten', routerShift: 10 };
  if (ratio >= 0.12) return { level: 'warn', routerShift: 0 };
  return { level: 'ok', routerShift: 0 };
}

export class BudgetGovernor {
  constructor({ ledger = new BudgetLedger() } = {}) {
    this.ledger = ledger;
  }

  state(consumed, total) {
    return ladderState(total ? consumed / total : 0);
  }

  allowed(state, risk) {
    switch (state) {
      case 'green':
        return { convene: true, lens: true, maxLenses: 3, approval: false };
      case 'yellow':
        return { convene: true, lens: true, maxLenses: 2, approval: false };
      case 'orange':
        return { convene: false, lens: risk >= 35, maxLenses: 1, approval: false };
      case 'red':
        return { convene: false, lens: false, maxLenses: 0, approval: risk >= 50 };
      default:
        return { convene: false, lens: false, maxLenses: 0, approval: false };
    }
  }

  record(row) {
    this.ledger.record(row);
  }

  totalTokens() {
    const t = this.ledger.total();
    return t.tokens_in + t.tokens_out;
  }

  byCategory() {
    return this.ledger.byCategory();
  }
}