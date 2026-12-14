/**
 * Runtime configuration and flags.
 *
 * Every evolving subsystem is behind a flag. `evolution.enabled=false` is the
 * kill switch: baseline behaviour with no memory, doctrine or tuning applied.
 * Flags are data (localStorage) and are never edited by the agent on its own.
 */

export interface EiFlags {
  evolution: { enabled: boolean };
  runtime: { graph: boolean };
  context: { assemblerV2: boolean; shadow: boolean };
  trace: { consent: 'granted' | 'denied' | 'unset' };
  thinkTank: { enabled: boolean };
  canopy: { enabled: boolean };
}

export const DEFAULT_FLAGS: EiFlags = {
  evolution: { enabled: true },
  runtime: { graph: true },
  context: { assemblerV2: false, shadow: true },
  trace: { consent: 'unset' },
  thinkTank: { enabled: true },
  canopy: { enabled: true },
};

const KEY = 'ei-flags-v1';

export function loadFlags(): EiFlags {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT_FLAGS);
    const parsed = JSON.parse(raw) as Partial<EiFlags>;
    return {
      evolution: { ...DEFAULT_FLAGS.evolution, ...parsed.evolution },
      runtime: { ...DEFAULT_FLAGS.runtime, ...parsed.runtime },
      context: { ...DEFAULT_FLAGS.context, ...parsed.context },
      trace: { ...DEFAULT_FLAGS.trace, ...parsed.trace },
      thinkTank: { ...DEFAULT_FLAGS.thinkTank, ...parsed.thinkTank },
      canopy: { ...DEFAULT_FLAGS.canopy, ...parsed.canopy },
    };
  } catch {
    return structuredClone(DEFAULT_FLAGS);
  }
}

export function saveFlags(flags: EiFlags): void {
  localStorage.setItem(KEY, JSON.stringify(flags));
}

export const APP = {
  name: 'ei',
  tagline: 'evolving intelligence',
} as const;
