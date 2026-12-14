// Hypothesis queue (spec §6.13 / §8.3). Constraints: scripted_check is read-only,
// token-capped <=2000, and runs only when idle + charging + background learning;
// natural_experiment is observe-only (never an A/B on owner code); there is no
// cross-user sharing surface and no always-on background spend.

export const MAX_SCRIPTED_TOKENS = 2000;

export class HypothesisQueue {
  constructor({ clock } = {}) {
    this.clock = clock;
    this.items = [];
  }

  add({ statement, prior = 0.5, test_plan, kind, token_cap = 0, kill_criteria } = {}) {
    if (kind !== 'natural_experiment' && kind !== 'scripted_check') return { ok: false, reason: 'bad kind' };
    if (kind === 'scripted_check') {
      if (token_cap > MAX_SCRIPTED_TOKENS) return { ok: false, reason: 'token cap > 2000' };
      if (!test_plan || !test_plan.readOnly) return { ok: false, reason: 'scripted_check must be read-only' };
    }
    const h = {
      id: 'H' + (this.items.length + 1),
      statement,
      prior,
      test_plan,
      kind,
      token_cap: kind === 'scripted_check' ? token_cap : 0,
      kill_criteria,
      status: 'open',
    };
    this.items.push(h);
    return { ok: true, hypothesis: h };
  }

  canRun(h, { idle = false, charging = false, backgroundLearning = false } = {}) {
    if (!h || h.kind !== 'scripted_check') return false;
    return idle && charging && backgroundLearning;
  }

  record(id, { outcome } = {}) {
    const h = this.items.find((x) => x.id === id);
    if (!h) return null;
    if (['supported', 'refuted', 'abandoned'].includes(outcome)) h.status = outcome;
    return h;
  }

  list() {
    return this.items;
  }
}