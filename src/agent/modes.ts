import type { Mode } from './types';

export interface ModePolicy {
  label: string;
  /** Whether the agent may propose file writes at all. */
  writes: 'none' | 'confirmed' | 'full';
  /** Debug and Build still require the plan card before acting. */
  planGate: boolean;
  description: string;
}

export const MODE_POLICY: Record<Mode, ModePolicy> = {
  ask: {
    label: 'ask',
    writes: 'none',
    // Ask issues no writes, so there is nothing for a plan approval to
    // authorise. The run answers immediately (Wave 0.4).
    planGate: false,
    description: 'Answers and explanations only. No file writes.',
  },
  debug: {
    label: 'debug',
    writes: 'confirmed',
    planGate: true,
    description: 'Read-only investigation; any write must be approved hunk by hunk.',
  },
  build: {
    label: 'build',
    writes: 'full',
    planGate: true,
    description: 'Full access, still through the plan card and the write gate.',
  },
};

export function canProposeWrites(mode: Mode): boolean {
  return MODE_POLICY[mode].writes !== 'none';
}
