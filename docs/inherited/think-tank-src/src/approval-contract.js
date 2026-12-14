// Approval DATA contract (spec §7.2 B / G10). The CARD UI is Attach-phase; this is
// the payload the card renders. Nothing here auto-executes.

export const APPROVAL_ACTIONS = ['use_safer_plan', 'approve_anyway', 'cancel'];

export function buildApprovalRequest({ id, action, reason, evidence = [], hardBlock = false } = {}) {
  const evidenceChips = evidence.map((e) => ({
    kind: e.kind || 'trace',
    id: e.id,
    label: e.label || `${e.kind || 'trace'} ${e.id}`,
  }));
  return {
    id,
    title: String(action || ''),
    reason: String(reason || '').trim(),
    evidenceChips,
    actions: APPROVAL_ACTIONS.slice(),
    requireSecondTap: !!hardBlock,
  };
}

export function validateApprovalRequest(req) {
  if (!req || typeof req !== 'object') return { ok: false, reason: 'not an object' };
  if (!req.id) return { ok: false, reason: 'missing id' };
  if (!req.title) return { ok: false, reason: 'missing title' };
  if (String(req.reason).split('\n').length > 2) return { ok: false, reason: 'reason exceeds 2 lines' };
  if (!Array.isArray(req.evidenceChips) || req.evidenceChips.length < 1) return { ok: false, reason: 'needs >=1 evidence chip' };
  if (req.evidenceChips.length > 3) return { ok: false, reason: 'exceeds 3 evidence chips' };
  if (!Array.isArray(req.actions) || req.actions.length !== 3) return { ok: false, reason: 'needs exactly 3 actions' };
  return { ok: true, reason: 'ok' };
}