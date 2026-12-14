// Case Filer (spec §6.7): async, cheap-model draft with a fixed template.
// Template validation is CODE: missing sections or unresolvable evidence handles
// reject the draft (one retry, then a minimal rule-based case). A case file MUST
// separate observation (facts with handles) from hypothesis (a guess, never
// promoted on its own).

import { countTokens } from './recorder.js';

export const CASE_TEMPLATE_MAX_TOKENS = 800;

export function validateCaseDraft(draft, resolver) {
  if (!draft || typeof draft !== 'object') return { ok: false, reason: 'not an object' };
  if (!Array.isArray(draft.observed) || draft.observed.length < 1) return { ok: false, reason: 'needs >=1 observation' };
  if (typeof draft.hypothesis !== 'string') return { ok: false, reason: 'needs hypothesis string' };
  if (!(draft.winning_move === null || typeof draft.winning_move === 'string')) return { ok: false, reason: 'bad winning_move' };
  if (!Array.isArray(draft.candidate_lessons) || draft.candidate_lessons.length > 3) return { ok: false, reason: 'candidate_lessons must be <=3' };
  for (const o of draft.observed) {
    if (!o || typeof o.text !== 'string' || !o.text) return { ok: false, reason: 'observation needs text' };
    if (!Array.isArray(o.evidence)) return { ok: false, reason: 'observation needs evidence[]' };
    for (const h of o.evidence) if (!resolver.resolve(h).valid) return { ok: false, reason: `unresolvable handle ${h}` };
  }
  for (const l of draft.candidate_lessons) {
    if (typeof l !== 'string' || l.length > 160) return { ok: false, reason: 'bad candidate lesson' };
  }
  if (countTokens(JSON.stringify(draft)) > CASE_TEMPLATE_MAX_TOKENS) return { ok: false, reason: 'exceeds 800 tokens' };
  return { ok: true, reason: 'ok' };
}

function minimalCase(task, outcome, now) {
  const id = (task && task.id) || 'x';
  const evidence = (outcome && outcome.evidence) || [];
  return {
    id: 'case_' + id,
    task_id: id,
    minimal: true,
    observed: [{ text: `Task ${id} outcome ${(outcome && outcome.label) || 'unknown'}`, evidence }],
    hypothesis: '',
    winning_move: null,
    candidate_lessons: [],
    label: outcome && outcome.label,
    created_ms: now,
  };
}

export async function fileCase({ task, outcome, provider, resolver, clock } = {}) {
  const input = { task: task && task.id };
  let draft = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    let res;
    try {
      res = await provider.complete({ role: 'case', input });
    } catch {
      res = { behavior: 'timeout', output: null };
    }
    if (!res || res.behavior !== 'ok' || res.output == null) continue;
    let parsed = res.output;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        parsed = null;
      }
    }
    if (!parsed) continue;
    if (validateCaseDraft(parsed, resolver).ok) {
      draft = parsed;
      break;
    }
  }
  const now = clock ? clock.wallMs() : 0;
  if (!draft) return minimalCase(task, outcome, now);
  const id = (task && task.id) || 'x';
  return {
    id: 'case_' + id,
    task_id: id,
    minimal: false,
    ...draft,
    label: outcome && outcome.label,
    created_ms: now,
  };
}