// Retrieval & injection (spec §6.9). Candidate set -> score -> pack under the
// 400-token Core Orders cap with a 150-token owner-forbid reserve (INV-06),
// byte-stable (sorted by id). Also JIT hints (<=200) and Recall (<=2 x 120).

import { normalizeSignature } from './signature.js';
import { countTokens } from './recorder.js';
import { confidence } from './doctrine.js';

export const M_LEVEL = [1.0, 0.7, 0.45, 0.25];
export const A_AUTH = { owner: 1.0, verified: 0.8, inferred: 0.6 };
export const E_EFFECT = { forbid: 1.2, require_check: 1.0, prefer: 0.8, warn: 0.7 };

// Memoized normalized signatures: retrieval runs over hundreds of entries, so we
// normalize each distinct signature once instead of per comparison.
const PARTS_CACHE = new Map();
function parts(sig) {
  let p = PARTS_CACHE.get(sig);
  if (!p) {
    p = normalizeSignature(sig).split('|');
    PARTS_CACHE.set(sig, p);
  }
  return p;
}
function levelParts(pa, pb) {
  if (pa[0] !== pb[0]) return -1;
  if (pa[4] !== pb[4]) return -1;
  if (pa[1] !== pb[1]) return 3;
  if (pa[2] !== pb[2]) return 2;
  if (pa[3] !== pb[3]) return 1;
  return 0;
}

export function ageFactor(ageDays) {
  return Math.max(0.3, Math.pow(0.5, ageDays / 45));
}

export function scoreDoctrine(d, { level = 3, nowMono = 0 } = {}) {
  const M = M_LEVEL[level] ?? 0.25;
  const A = A_AUTH[d.authority] ?? 0.6;
  const conf = confidence(d);
  const ageDays = Math.max(0, (nowMono - (d.validated_ms || 0)) / 86400000);
  const R = d.authority === 'owner' ? 1.0 : ageFactor(ageDays);
  const E = E_EFFECT[d.effect] ?? 0.7;
  return M * A * conf * R * E;
}

export function selectCandidates(doctrines, { signature, scope, activeModel, nowMono = 0 } = {}) {
  const q = parts(signature);
  const out = [];
  for (const d of doctrines) {
    if (d.status !== 'standing' && d.status !== 'contested') continue;
    if (d.scope !== 'global' && d.scope !== scope) continue;
    const level = levelParts(q, parts(d.signature));
    if (level < 0 || level > 3) continue;
    if (d.model_scope != null && activeModel != null && d.model_scope !== activeModel) continue;
    // Cache the score on the entry (avoids allocating a copy per entry per call).
    d._level = level;
    d._score = scoreDoctrine(d, { level, nowMono });
    out.push(d);
  }
  return out;
}

function line(d) {
  return `- [${d.id} ${d.authority} ${d.effect}] ${d.statement} (${d.scope})`;
}

export function packInjection(candidates, { maxTokens = 400, reserve = 150, maxEntries = 5 } = {}) {
  const list = candidates.slice().sort((a, b) => (b._score || 0) - (a._score || 0));
  const forbid = list.filter((d) => d.effect === 'forbid' && d.authority === 'owner');
  const others = list.filter((d) => !(d.effect === 'forbid' && d.authority === 'owner'));

  const picked = [];
  let tokens = 0;
  let reserveUsed = 0;
  const push = (d) => {
    const l = line(d);
    const t = countTokens(l) + 1;
    if (tokens + t > maxTokens) return false;
    picked.push({ id: d.id, line: l });
    tokens += t;
    return true;
  };

  for (const d of forbid) {
    if (push(d)) reserveUsed += countTokens(line(d)) + 1;
    else break;
  }
  let entries = 0;
  for (const d of others) {
    if (entries >= maxEntries) break;
    if (push(d)) entries += 1;
    else break;
  }

  picked.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const text = picked.map((p) => p.line).join('\n');
  return { text, tokens: countTokens(text), injectedIds: picked.map((p) => p.id), reserveUsed };
}

export function buildRecall(cases, { risk = 0, signature, maxItems = 2, maxTokens = 120 } = {}) {
  if (risk < 20) return [];
  const q = parts(signature);
  const matched = cases.filter((c) => levelParts(q, parts(c.signature)) >= 0).slice(0, maxItems);
  const out = [];
  for (const c of matched) {
    const summary = String(c.summary || '').slice(0, maxTokens * 4);
    const t = countTokens(summary);
    if (t > maxTokens) continue;
    out.push({ id: c.id, summary, tokens: t });
  }
  return out;
}

export function jitHints(doctrines, { signature, maxTokens = 200 } = {}) {
  const q = parts(signature);
  const matched = doctrines
    .filter((d) => (d.status === 'standing' || d.status === 'contested') && levelParts(q, parts(d.signature)) >= 0)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const lines = [];
  let tokens = 0;
  for (const d of matched) {
    const l = line(d);
    const t = countTokens(l) + 1;
    if (tokens + t > maxTokens) break;
    lines.push(l);
    tokens += t;
  }
  const text = lines.join('\n');
  return { text, tokens: countTokens(text), injectedIds: matched.slice(0, lines.length).map((d) => d.id) };
}