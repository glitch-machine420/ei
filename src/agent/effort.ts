import type { Mode } from './types';

export type EffortTier = 'T0' | 'T1' | 'T2' | 'T3';

export interface EffortProfile {
  tier: EffortTier;
  label: string;
  maxSteps: number;
  reasoning: 'minimal' | 'low' | 'medium' | 'high';
  description: string;
}

export const EFFORT_PROFILES: Record<EffortTier, EffortProfile> = {
  T0: { tier: 'T0', label: 'reflex', maxSteps: 1, reasoning: 'minimal', description: 'One-shot answer, no tools.' },
  T1: { tier: 'T1', label: 'light', maxSteps: 3, reasoning: 'low', description: 'Small, well-specified change.' },
  T2: { tier: 'T2', label: 'standard', maxSteps: 8, reasoning: 'medium', description: 'Multi-file or multi-step work.' },
  T3: { tier: 'T3', label: 'deep', maxSteps: 20, reasoning: 'high', description: 'Investigation, refactor or unclear root cause.' },
};

/**
 * Deterministic effort selection. The tier is derived from the task and the
 * mode, not from a model's self-assessment, so it is testable and a tuning
 * change can be shadow-tested against it (E6).
 */
export function selectEffort(task: string, mode: Mode): EffortProfile {
  if (mode === 'ask' && task.length < 240 && !/\bfix|debug|refactor|build\b/i.test(task)) {
    return EFFORT_PROFILES.T0;
  }
  if (/\brefactor|investigate|why|root cause|across|migrate\b/i.test(task) || task.length > 1200) {
    return EFFORT_PROFILES.T3;
  }
  if (mode === 'debug' || /\bfix|bug|error|fail|test\b/i.test(task) || task.length > 400) {
    return EFFORT_PROFILES.T2;
  }
  return EFFORT_PROFILES.T1;
}
