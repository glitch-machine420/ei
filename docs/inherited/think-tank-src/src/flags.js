// Think Tank settings flags (spec §0.3 / §7.2 F). Master switch default OFF.

export const REVIEW_LEVELS = { quiet: -10, balanced: 0, strict: 10 };

export function reviewLevelShift(level) {
  return REVIEW_LEVELS[level] ?? 0;
}

export const THINK_TANK_SETTINGS = Object.freeze({
  enabled: false,
  reflex: false,
  lenses: false,
  doctrine_injection: false,
  scout: false,
  reviewLevel: 'balanced',
  backgroundLearning: false,
  retentionDays: 30,
});

export function createSettings(initial = {}) {
  const s = { ...THINK_TANK_SETTINGS, ...initial };
  return {
    get(k) {
      return s[k];
    },
    set(k, v) {
      s[k] = v;
    },
    reset() {
      Object.assign(s, THINK_TANK_SETTINGS);
    },
    all() {
      return { ...s };
    },
  };
}