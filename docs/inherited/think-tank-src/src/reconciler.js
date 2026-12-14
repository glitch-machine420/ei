// Reconciler (spec §6.5): deterministic code. Verifies evidence, downgrades an
// unverified veto to a concern (INV-02), applies precedence, collects dissent,
// and builds the escalation payload. No model calls.

import { verifyClaims } from './evidence.js';
import { buildApprovalRequest } from './approval-contract.js';
import { runLens } from './lens.js';

const PRECEDENCE = { reflex: 0, conservator: 1, skeptic: 2, treasurer: 3, shipper: 4 };

export function precedenceRank(role, budgetState = 'green') {
  if (role === 'treasurer') return budgetState === 'orange' || budgetState === 'red' ? PRECEDENCE.treasurer : 99;
  return PRECEDENCE[role] ?? 50;
}

function chipsFromHandles(handles) {
  const chips = handles.slice(0, 3).map((h) => {
    const m = /^ev:([a-z]+):(.+)$/.exec(String(h));
    return { kind: m ? m[1] : 'trace', id: m ? m[2] : String(h) };
  });
  return chips.length ? chips : [{ kind: 'trace', id: 'veto' }];
}

export function reconcile({ plan, lensResults = [], reflex, resolver, budgetState = 'green', ownerApproval = false } = {}) {
  const verifiedLens = [];
  const downgraded = [];
  const watchItems = [];
  const proposed = [];
  const dissent = [];
  let verifiedEvidence = 0;
  let unverifiedEvidence = 0;

  for (const r of lensResults) {
    if (!r || r.stance === 'no_opinion') continue;
    const v = verifyClaims(r.claims || [], resolver);
    verifiedEvidence += v.verified;
    unverifiedEvidence += v.unverified;

    let stance = r.stance;
    let wasDowngraded = false;
    if (stance === 'veto' && v.validHandles.length === 0) {
      stance = 'concern';
      wasDowngraded = true;
      downgraded.push({ lens: r.role, from: 'veto', to: 'concern' });
    }

    const norm = {
      ...r,
      lens: r.lens || r.role,
      stance,
      claims: v.claims,
      validHandles: v.validHandles,
      downgraded: r.downgraded || wasDowngraded,
    };

    if (stance === 'veto') {
      const claimText = (v.claims[0] && v.claims[0].text) || 'veto';
      dissent.push({ lens: r.role, claim: claimText, evidence: v.validHandles, overruled: false, vindicated: null });
    }
    if (stance === 'concern') {
      for (const c of v.claims) if (c.text) watchItems.push(c.text);
    }
    if (typeof r.proposed_change === 'string' && r.proposed_change) proposed.push(r.proposed_change);
    verifiedLens.push(norm);
  }

  const proposedChanges = [...new Set(proposed)];
  const reflexBlock = !!(reflex && reflex.action === 'block' && !ownerApproval);
  const vetoes = verifiedLens
    .filter((l) => l.stance === 'veto')
    .sort((a, b) => precedenceRank(a.role, budgetState) - precedenceRank(b.role, budgetState));
  const blocked = reflexBlock || vetoes.length > 0;
  const blockReason = reflexBlock ? 'reflex' : vetoes.length ? 'veto' : null;

  let approvalRequest = null;
  if (blocked && vetoes.length > 0) {
    const v0 = vetoes[0];
    const claim = (v0.claims[0] && v0.claims[0].text) || 'plan blocked';
    approvalRequest = buildApprovalRequest({
      id: 'ap_' + ((plan && plan.id) || 'p0'),
      action: 'apply plan',
      reason: claim,
      evidence: chipsFromHandles(v0.validHandles),
      hardBlock: false,
    });
  }

  const planChanged = proposedChanges.length > 0 || watchItems.length > 0 || vetoes.length > 0;

  return {
    blocked,
    blockReason,
    lensResults: verifiedLens,
    vetoes,
    downgraded,
    watchItems,
    proposedChanges,
    dissent,
    verifiedEvidence,
    unverifiedEvidence,
    approvalRequest,
    planChanged,
  };
}

// One revision (spec §6.5 step 4-5): re-run Reflex and ONLY the vetoing lens on
// the revised plan. If the veto clears and Reflex allows, proceed; otherwise
// escalate to the approval card. Nothing auto-executes.
export async function reviseAndRecheck({
  plan,
  rec,
  vetoingRole,
  revisedPlan,
  provider,
  resolver,
  reflex,
  budgetState = 'green',
  clock,
  timeoutMs,
  maxOutTokens,
} = {}) {
  const reflex1 = reflex || { action: 'allow' };
  const pack = JSON.stringify(revisedPlan);
  let recheck = null;
  if (vetoingRole) {
    recheck = await runLens({ role: vetoingRole, pack, provider, clock, budgetState, timeoutMs, maxOutTokens });
  }
  const stillVeto = !!(recheck && recheck.stance === 'veto');
  const reflexBlock = reflex1.action === 'block';

  if (!stillVeto && !reflexBlock) {
    return {
      blocked: false,
      escalated: false,
      revised: true,
      recheck,
      dissent: (rec.dissent || []).map((d) => ({ ...d, overruled: false, vindicated: null })),
    };
  }

  const v = recheck ? verifyClaims(recheck.claims || [], resolver) : null;
  const reason = stillVeto ? (recheck.claims[0] && recheck.claims[0].text) || 'veto persists' : 'hard Reflex block';
  const approvalRequest = buildApprovalRequest({
    id: 'ap_' + ((plan && plan.id) || 'p0'),
    action: 'apply revised plan',
    reason,
    evidence: chipsFromHandles(v ? v.validHandles : []),
    hardBlock: !!reflexBlock,
  });
  return {
    blocked: true,
    escalated: true,
    revised: true,
    recheck,
    approvalRequest,
    dissent: (rec.dissent || []).map((d) => ({ ...d, overruled: true, vindicated: null })),
  };
}