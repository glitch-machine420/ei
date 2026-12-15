/**
 * Shadow mode: build the v2 payload beside the legacy one, log it redacted, and
 * send the legacy payload (docs/ei/CONTEXT_SPEC.md C8).
 *
 * Everything here is additive. If any step throws, the caller keeps the legacy
 * request and records the failure (C10).
 */

import type { TraceRecorder } from '../agent/traces';
import type { Mode } from '../agent/types';
import { assembleContext, renderContext, type AssembleInput, type AssembledContext } from './assembler';
import { estimateTokens } from './budget';
import { buildLegacyPayload, legacyBytes, type LegacyPayload } from './legacy';

export interface ShadowResult {
  ok: boolean;
  payload: LegacyPayload;
  v2?: { context: AssembledContext; rendered: string };
  diff?: {
    legacyTokens: number;
    v2Tokens: number;
    deltaTokens: number;
    sections: string[];
    violations: string[];
  };
  error?: string;
}

export interface ShadowInput {
  task: string;
  mode: Mode;
  context: AssembleInput;
  traces?: TraceRecorder;
}

export function buildShadowPayload(input: ShadowInput): ShadowResult {
  const payload = buildLegacyPayload({ task: input.task, mode: input.mode });
  try {
    const context = assembleContext(input.context);
    const rendered = renderContext(context);
    const legacy = buildLegacyPayload({ task: input.task, mode: input.mode });
    const legacyTokens = estimateTokens(legacyBytes(legacy));
    const diff = {
      legacyTokens,
      v2Tokens: context.totalTokens,
      deltaTokens: context.totalTokens - legacyTokens,
      sections: context.sections.map((s) => `${s.id}:${s.tokens}${s.truncated ? '*' : ''}`),
      violations: context.violations,
    };
    input.traces?.record('context.shadow', 'system', {
      // Redaction runs inside the recorder before this payload is stored.
      mode: input.mode,
      diff,
      v2: rendered,
    });
    return { ok: true, payload, v2: { context, rendered }, diff };
  } catch (err) {
    const error = (err as Error).message;
    input.traces?.record('context.shadow', 'system', { error }, 'error');
    return { ok: false, payload, error };
  }
}
