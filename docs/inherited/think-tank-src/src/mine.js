// Candidate mining (spec §6.8 creation): case files propose `candidate` doctrine.
// Untrusted/agent-only sources never create doctrine (INV-01).

import { canCreateDoctrine } from './trust.js';

export function mineCandidates(cases, engine, { trust } = {}) {
  const out = [];
  for (const c of cases) {
    const t = c.trust || trust || 'tool_trusted';
    if (!canCreateDoctrine(t)) continue;
    for (const lesson of c.candidate_lessons || []) {
      const r = engine.createCandidate({
        statement: lesson,
        scope: c.scope || 'global',
        signature: c.signature,
        effect: 'warn',
        authority: 'inferred',
        evidence: c.evidence || ['ev:case:' + c.id],
        trust: t,
        modelScope: c.model_scope || null,
      });
      if (r.ok) out.push(r.doctrine);
    }
  }
  return out;
}