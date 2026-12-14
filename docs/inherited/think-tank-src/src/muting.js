// Lens muting (spec §6.10 / Part 10): a lens whose Plan-Change Yield stays below
// 15% over >= 20 firings is muted until retuned. Muted lenses are excluded from
// the convene set.

import { planChangeYield } from './activity.js';

export class LensMuter {
  constructor({ threshold = 0.15, minFirings = 20 } = {}) {
    this.threshold = threshold;
    this.minFirings = minFirings;
    this.runs = new Map();
    this.muted = new Set();
  }

  record(role, run) {
    if (!this.runs.has(role)) this.runs.set(role, []);
    this.runs.get(role).push(run);
  }

  pcy(role) {
    return planChangeYield(this.runs.get(role) || []).pcy;
  }

  maybeMute() {
    for (const [role, runs] of this.runs) {
      if (runs.length >= this.minFirings && planChangeYield(runs).pcy < this.threshold) this.muted.add(role);
    }
    return [...this.muted];
  }

  isMuted(role) {
    return this.muted.has(role);
  }

  mutedRoles() {
    return [...this.muted];
  }
}