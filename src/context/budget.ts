/**
 * Per-section budgets for context v2 (docs/ei/CONTEXT_SPEC.md, D-022/D-027).
 * The memory figure is the inherited spec's number; the rest are proposals.
 */

export const MEMORY_CAP_TOKENS = 600;
export const DOCTRINE_CAP_TOKENS = 400;

export const SECTION_BUDGETS = {
  rules: 1200,
  mode: 300,
  plan: 600,
  workspace: 400,
  dna: 600,
  memory: MEMORY_CAP_TOKENS,
  conversation: 0, // derived from the remainder
} as const;

export const TOTAL_BUDGET_TOKENS = 6000;

/** Truncation priority: earlier sections are kept at the expense of later ones. */
export const TRUNCATION_ORDER = [
  'conversation',
  'memory',
  'dna',
  'workspace',
  'plan',
] as const;

export type SectionId = keyof typeof SECTION_BUDGETS;

/** Conservative estimate; real count_tokens calibration is UNVERIFIED (C6). */
export function estimateTokens(text: string): number {
  return Math.max(0, Math.ceil((text ?? '').length / 4));
}
