/**
 * The legacy request, described exactly as the runtime already builds it.
 *
 * The shadow proof hashes these bytes with the flag off and on and requires
 * them to be identical in every turn: that is the only honest way to say "the
 * new assembler changed nothing that was sent".
 */

import type { Mode } from '../agent/types';

export interface LegacyPayload {
  task: string;
  mode: Mode;
}

export function buildLegacyPayload(input: { task: string; mode: Mode }): LegacyPayload {
  return { task: input.task, mode: input.mode };
}

/** Stable serialisation: keys in a fixed order, no whitespace. */
export function legacyBytes(payload: LegacyPayload): string {
  return JSON.stringify({ task: payload.task, mode: payload.mode });
}

export function legacyHashInput(payload: LegacyPayload): string {
  return legacyBytes(payload);
}
