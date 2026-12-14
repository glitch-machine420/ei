// Lens Runner (spec §6.4): a lens is a bounded, schema-validated function call,
// NOT an autonomous chat. This module validates the strict JSON output, enforces
// per-call caps (<=600 out, <=1500 in, 8s timeout), and applies veto authority.
// Evidence verification is the Reconciler's job (code, not model).

import { countTokens } from './recorder.js';

export const LENS_ROLES = ['skeptic', 'conservator'];
export const LENS_STANCES = ['endorse', 'concern', 'challenge', 'veto'];
export const LENS_OUTPUT_TOKEN_CAP = 600;
export const LENS_PACK_TOKEN_CAP = 1500;
export const LENS_TIMEOUT_MS = 8000;

export function validateLensOutput(o) {
  if (!o || typeof o !== 'object') return { ok: false, reason: 'not an object' };
  if (typeof o.lens !== 'string') return { ok: false, reason: 'lens' };
  if (!LENS_STANCES.includes(o.stance)) return { ok: false, reason: 'stance' };
  if (!Array.isArray(o.claims)) return { ok: false, reason: 'claims' };
  for (const c of o.claims) {
    if (!c || typeof c.text !== 'string' || c.text.length > 200) return { ok: false, reason: 'claim text >200' };
    if (!Array.isArray(c.evidence)) return { ok: false, reason: 'claim evidence' };
  }
  if (!(o.proposed_change === null || (typeof o.proposed_change === 'string' && o.proposed_change.length <= 300))) {
    return { ok: false, reason: 'proposed_change' };
  }
  if (!Array.isArray(o.unverified_assumptions)) return { ok: false, reason: 'unverified_assumptions' };
  if (!Number.isInteger(o.severity) || o.severity < 1) return { ok: false, reason: 'severity' };
  return { ok: true, reason: 'ok' };
}

function noOpinion(role, reason) {
  return {
    role,
    stance: 'no_opinion',
    claims: [],
    proposed_change: null,
    unverified_assumptions: [],
    severity: 1,
    behavior: 'no_opinion',
    reason,
    downgraded: false,
    tokensOut: 0,
  };
}

async function invoke(provider, role, input, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve(provider.complete({ role, input })),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('LENS_TIMEOUT')), timeoutMs);
      }),
    ]);
  } catch {
    return { role, behavior: 'timeout', output: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function vetoAllowed(role, budgetState) {
  if (role === 'skeptic' || role === 'conservator') return true;
  if (role === 'treasurer') return budgetState === 'orange' || budgetState === 'red';
  return false; // shipper may challenge, never veto
}

export async function runLens({
  role,
  pack,
  provider,
  clock: _clock,
  timeoutMs = LENS_TIMEOUT_MS,
  maxOutTokens = LENS_OUTPUT_TOKEN_CAP,
  budgetState = 'green',
  maxPackTokens = LENS_PACK_TOKEN_CAP,
} = {}) {
  if (countTokens(JSON.stringify(pack == null ? {} : pack)) > maxPackTokens) return noOpinion(role, 'pack oversize');

  let res = await invoke(provider, role, pack, timeoutMs);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!res || res.behavior === 'timeout') return noOpinion(role, 'timeout');
    if (res.output == null) return noOpinion(role, 'empty');
    if (countTokens(res.output) > maxOutTokens) {
      if (attempt === 0) {
        res = await invoke(provider, role, pack, timeoutMs);
        continue;
      }
      return noOpinion(role, 'oversize');
    }
    let parsed = res.output;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        parsed = null;
      }
    }
    const v = parsed ? validateLensOutput(parsed) : { ok: false, reason: 'parse' };
    if (!v.ok) {
      if (attempt === 0) {
        res = await invoke(provider, role, pack, timeoutMs);
        continue;
      }
      return noOpinion(role, 'invalid');
    }
    const out = {
      ...parsed,
      behavior: 'ok',
      downgraded: false,
      tokensOut: countTokens(typeof res.output === 'string' ? res.output : JSON.stringify(res.output)),
    };
    if (out.stance === 'veto' && !vetoAllowed(role, budgetState)) {
      out.stance = 'concern';
      out.downgraded = true;
    }
    return out;
  }
  return noOpinion(role, 'invalid');
}