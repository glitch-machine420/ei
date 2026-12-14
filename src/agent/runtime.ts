import type { EiFlags } from '../core/config';

export type RuntimeKind = 'graph' | 'legacy';

/**
 * Runtime selection behind the `runtime.graph` kill switch. `false` restores the
 * legacy single-turn loop; the write gate and checklist stay identical.
 */
export function selectRuntime(flags: EiFlags): RuntimeKind {
  return flags.runtime.graph ? 'graph' : 'legacy';
}
