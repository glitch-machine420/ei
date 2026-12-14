// Interruption budget (spec §7.3 / INV-12): <=1 per task, <=3 per hour; overflow
// degrades to a silent watch item.

export class InterruptionBudget {
  constructor({ maxPerTask = 1, maxPerHour = 3 } = {}) {
    this.maxPerTask = maxPerTask;
    this.maxPerHour = maxPerHour;
    this.perTask = new Map();
    this.perHour = new Map();
  }

  tryInterrupt({ taskId, hourKey } = {}) {
    const t = this.perTask.get(taskId) || 0;
    const h = this.perHour.get(hourKey) || 0;
    if (t >= this.maxPerTask || h >= this.maxPerHour) return { allowed: false, silent: true };
    this.perTask.set(taskId, t + 1);
    this.perHour.set(hourKey, h + 1);
    return { allowed: true, silent: false };
  }
}