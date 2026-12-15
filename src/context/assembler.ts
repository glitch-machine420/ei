/**
 * Context v2 assembler (docs/ei/CONTEXT_SPEC.md).
 *
 * Builds the seven sections, enforces per-section budgets and a deterministic
 * truncation order, wraps every piece of untrusted text in delimiters, and
 * reports invariant violations instead of silently producing a bad payload.
 * The rules section is never truncated: if the rules do not fit, the caller is
 * told to fall back to the legacy payload.
 */

import type { ProjectDna } from '../brain/dna';
import type { BrainRecord } from '../brain/types';
import { SECTION_BUDGETS, TOTAL_BUDGET_TOKENS, TRUNCATION_ORDER, estimateTokens, type SectionId } from './budget';

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssembleInput {
  rules: string;
  mode: string;
  planState: string;
  workspaceBrief: string;
  dna: ProjectDna;
  memory: { record: BrainRecord; why: string }[];
  conversation: ConversationTurn[];
}

export interface Section {
  id: SectionId;
  text: string;
  tokens: number;
  truncated: boolean;
}

export interface AssembledContext {
  sections: Section[];
  totalTokens: number;
  violations: string[];
  /** Deterministic order of section ids, for logs and tests. */
  order: SectionId[];
}

export const UNTRUSTED_OPEN = '<untrusted source="memory">';
export const UNTRUSTED_CLOSE = '</untrusted>';

/** Memory and library text is data: it is quoted inside delimiters, never merged. */
export function wrapUntrusted(text: string): string {
  return `${UNTRUSTED_OPEN}\n${text}\n${UNTRUSTED_CLOSE}`;
}

function memoryBlock(memory: AssembleInput['memory']): string {
  if (!memory.length) return '';
  const lines = memory.map(
    (m) =>
      `- ${m.record.id} (${m.record.kind}, ${m.record.status}, ${m.record.confidence}) ` +
      `"${m.record.title}": ${m.record.text} [why: ${m.why}]`,
  );
  return wrapUntrusted(lines.join('\n'));
}

function dnaBlock(dna: ProjectDna): string {
  if (!dna.lines.length) return '';
  const lines = dna.lines.map((l) => `- ${l.section}: ${l.text} [${l.sourceIds.join(', ')}]`);
  return wrapUntrusted(lines.join('\n'));
}

function conversationBlock(turns: ConversationTurn[]): string {
  return turns.map((t) => `${t.role}: ${t.text}`).join('\n');
}

function truncateToBudget(text: string, budget: number, from: 'start' | 'end'): { text: string; truncated: boolean } {
  if (estimateTokens(text) <= budget) return { text, truncated: false };
  const keepChars = Math.max(0, budget * 4);
  const clipped = from === 'start' ? text.slice(0, keepChars) : text.slice(text.length - keepChars);
  return { text: clipped, truncated: true };
}

/** C5: trimming the window never leaves a lone assistant turn at the start. */
export function trimConversation(turns: ConversationTurn[], budget: number): ConversationTurn[] {
  const out = [...turns];
  const tokens = () => estimateTokens(conversationBlock(out));
  while (out.length > 1 && tokens() > budget) out.shift();
  while (out.length > 0 && out[0].role === 'assistant') out.shift();
  return out;
}

export function assembleContext(input: AssembleInput): AssembledContext {
  const violations: string[] = [];
  const budgets: Record<string, number> = { ...SECTION_BUDGETS };

  const rules = truncateToBudget(input.rules, budgets.rules, 'start');
  if (rules.truncated) {
    // C2: never shorten the rules; refuse instead.
    violations.push('rules exceed their budget; the assembler must not truncate them');
  }

  const fixed: Section[] = [
    { id: 'rules', text: input.rules, tokens: estimateTokens(input.rules), truncated: false },
    { id: 'mode', text: input.mode, tokens: estimateTokens(input.mode), truncated: false },
    { id: 'plan', text: input.planState, tokens: estimateTokens(input.planState), truncated: false },
    { id: 'workspace', text: input.workspaceBrief, tokens: estimateTokens(input.workspaceBrief), truncated: false },
    { id: 'dna', text: dnaBlock(input.dna), tokens: 0, truncated: false },
    { id: 'memory', text: memoryBlock(input.memory), tokens: 0, truncated: false },
    { id: 'conversation', text: '', tokens: 0, truncated: false },
  ];
  const byId = new Map(fixed.map((s) => [s.id, s]));

  for (const id of ['dna', 'memory'] as const) {
    const section = byId.get(id)!;
    section.tokens = estimateTokens(section.text);
    if (section.tokens > budgets[id]) {
      const clipped = truncateToBudget(section.text, budgets[id], 'start');
      section.text = clipped.text;
      section.tokens = estimateTokens(section.text);
      section.truncated = true;
    }
  }

  const used = fixed.reduce((sum, s) => sum + s.tokens, 0);
  const conversationBudget = Math.max(0, Math.min(budgets.conversation || TOTAL_BUDGET_TOKENS, TOTAL_BUDGET_TOKENS - used));
  let turns = trimConversation(input.conversation, conversationBudget);
  let conversationText = conversationBlock(turns);
  let conversationTokens = estimateTokens(conversationText);
  const conversation = byId.get('conversation')!;
  if (conversationTokens > conversationBudget) {
    // Still too long as a single turn: clip its start, which is the oldest text.
    const clipped = truncateToBudget(conversationText, conversationBudget, 'start');
    conversationText = clipped.text;
    conversationTokens = estimateTokens(conversationText);
    conversation.truncated = true;
    conversationTokens = estimateTokens(conversationText);
    turns = [];
  }
  conversation.text = conversationText;
  conversation.tokens = conversationTokens;

  // Deterministic overflow trimming for the remaining sections (C4).
  const order: Section[] = [
    byId.get('rules')!,
    byId.get('mode')!,
    byId.get('plan')!,
    byId.get('workspace')!,
    byId.get('dna')!,
    byId.get('memory')!,
    conversation,
  ];
  let total = order.reduce((sum, s) => sum + s.tokens, 0);
  for (const id of TRUNCATION_ORDER) {
    if (total <= TOTAL_BUDGET_TOKENS) break;
    const section = byId.get(id)!;
    const overflow = total - TOTAL_BUDGET_TOKENS;
    const nextBudget = Math.max(0, section.tokens - overflow);
    const clipped = truncateToBudget(section.text, nextBudget, 'start');
    total -= section.tokens - estimateTokens(clipped.text);
    section.text = clipped.text;
    section.tokens = estimateTokens(clipped.text);
    section.truncated = true;
  }

  if (estimateTokens(input.rules) > budgets.rules) {
    violations.push('rules section exceeds its budget');
  }
  // C3: untrusted text must never appear outside the delimiters.
  for (const section of order) {
    const head = section.text.slice(0, 40);
    if (section.id !== 'rules' && head.includes(UNTRUSTED_CLOSE) && !section.text.includes(UNTRUSTED_OPEN)) {
      violations.push(`${section.id} closes an untrusted block it never opened`);
    }
  }
  if (total > TOTAL_BUDGET_TOKENS) violations.push('total budget exceeded after truncation');

  return {
    sections: order,
    totalTokens: total,
    violations,
    order: order.map((s) => s.id),
  };
}

/** Renders the payload as one string, stable for hashing. */
export function renderContext(ctx: AssembledContext): string {
  return ctx.sections
    .filter((s) => s.text.trim().length > 0)
    .map((s) => `## ${s.id}\n${s.text}`)
    .join('\n\n');
}
