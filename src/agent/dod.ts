import type { CheckStatus, DodItem, EvidenceEvent } from './types';

export interface VerificationResult {
  ok: boolean;
  detail: string;
}

/**
 * Definition of Done. Statuses are computed from evidence events and one
 * machine verification result — never from model text. A checklist can only be
 * green when every item has its own proof; a rejected or missing step leaves
 * the item unverified and the run cannot be reported as done.
 */
export const DOD_REQUIREMENTS = [
  { id: 'plan', label: 'Plan approved by owner' },
  { id: 'write', label: 'Change applied from an approved diff' },
  { id: 'verify', label: 'Change verified by a machine check' },
] as const;

export function evaluateDod(
  events: EvidenceEvent[],
  verification: VerificationResult | null,
  opts: { requirePlan?: boolean } = {},
): DodItem[] {
  const has = (type: EvidenceEvent['type']) => events.filter((e) => e.type === type);
  const planOk = has('plan-approved').length > 0;
  const approved = has('diff-approved');
  const writeOk = approved.length > 0;
  const rejected = has('diff-rejected').length > 0;

  const planStatus: CheckStatus = planOk ? 'pass' : 'pending';
  const writeStatus: CheckStatus = writeOk ? 'pass' : rejected ? 'fail' : 'pending';

  let verifyStatus: CheckStatus = 'unverified';
  let verifyDetail = 'No machine verification has run.';
  if (writeOk && verification) {
    verifyStatus = verification.ok ? 'pass' : 'fail';
    verifyDetail = verification.detail;
  } else if (writeOk && !verification) {
    verifyStatus = 'unverified';
    verifyDetail = 'The change is applied but no check has proven it.';
  }

  const items: DodItem[] = [];
  if (opts.requirePlan !== false) {
    items.push({
      id: 'plan',
      label: DOD_REQUIREMENTS[0].label,
      status: planStatus,
      evidenceId: planOk ? has('plan-approved')[0].id : undefined,
    });
  }
  items.push(
    {
      id: 'write',
      label: DOD_REQUIREMENTS[1].label,
      status: writeStatus,
      evidenceId: writeOk ? approved[0].id : undefined,
      detail: rejected && !writeOk ? 'The change was rejected, so nothing was applied.' : undefined,
    },
    { id: 'verify', label: DOD_REQUIREMENTS[2].label, status: verifyStatus, detail: verifyDetail },
  );
  return items;
}

export function isGreen(items: DodItem[]): boolean {
  return items.length > 0 && items.every((i) => i.status === 'pass');
}

/** Honest one-line status derived from the checklist, not from intent. */
export function dodHeadline(items: DodItem[]): string {
  if (isGreen(items)) return 'done — every checklist item has evidence';
  const failed = items.filter((i) => i.status === 'fail');
  if (failed.length) return `not done — ${failed.length} item(s) failed`;
  const pending = items.filter((i) => i.status !== 'pass');
  return `not done — ${pending.length} item(s) still unproven`;
}
