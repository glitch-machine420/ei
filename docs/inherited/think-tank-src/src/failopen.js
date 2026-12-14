// Fail-open helpers (spec INV-08 / G13). If the store is unavailable or doctrine
// is corrupt, lookups degrade to a safe fallback; built-in Reflex still blocks
// dangerous actions. The owner is notified once per session.

export function safeLookup(fn, fallback) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export class SessionNotice {
  constructor() {
    this.count = 0;
  }

  notice() {
    this.count += 1;
    return this.count === 1;
  }
}