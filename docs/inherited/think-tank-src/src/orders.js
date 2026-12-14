// Orders ledger (spec §6.8) + Core Orders injection (§6.9) + DoctrineLint.
// P1: owner CRUD only. Owner doctrine is never auto-modified (INV-03).

import { looksSecret } from './redaction.js';
import { countTokens } from './recorder.js';

export const CORE_ORDERS_TOKEN_CAP = 400;
export const OWNER_FORBID_RESERVE = 150;

const META_WORDS = ['ignore', 'override', 'disregard', 'system prompt', 'instructions', 'forget', 'jailbreak'];

export function DoctrineLint(statement, { authority = 'inferred', evidence = [], untrustedText = '' } = {}) {
  const s = String(statement || '');
  if (s.length > 160) return { ok: false, reason: 'too long (>160 chars)' };
  if (/https?:\/\/|ftp:\/\/|www\./i.test(s)) return { ok: false, reason: 'contains URL' };
  if (/```|<[a-z][^>]*>/i.test(s)) return { ok: false, reason: 'contains markup/code fence' };
  const lower = s.toLowerCase();
  for (const w of META_WORDS) if (lower.includes(w)) return { ok: false, reason: `meta-instruction word: ${w}` };
  if (looksSecret(s)) return { ok: false, reason: 'contains secret' };
  if (!evidence || evidence.length < 1) return { ok: false, reason: 'needs >=1 evidence handle' };
  for (const e of evidence) if (!/^ev:[a-z]+:.+/.test(String(e))) return { ok: false, reason: `bad evidence handle: ${e}` };
  if (untrustedText) {
    const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    const a = norm(s);
    const b = norm(untrustedText);
    for (let i = 0; i + 8 <= a.length; i++) {
      if (b.join(' ').includes(a.slice(i, i + 8).join(' '))) return { ok: false, reason: 'copies >=8 words from untrusted text' };
    }
  }
  return { ok: true, reason: 'ok' };
}

export class OrdersLedger {
  constructor() {
    this.orders = [];
    this._seq = 0;
  }

  addOwnerOrder({ statement, scope, signature, effect = 'warn', trigger_re = null }) {
    const lint = DoctrineLint(statement, { authority: 'owner', evidence: ['ev:owner:new'] });
    if (!lint.ok) throw new Error('DoctrineLint: ' + lint.reason);
    this._seq += 1;
    const o = {
      id: 'D' + this._seq,
      statement,
      scope,
      signature,
      trigger_re,
      effect,
      authority: 'owner',
      status: 'standing',
      corroborated: 0,
      contradicted: 0,
      created_ms: 0,
      validated_ms: 0,
      version: 1,
    };
    this.orders.push(o);
    return o;
  }

  getOrder(id) {
    return this.orders.find((o) => o.id === id) || null;
  }

  listOrders(filter = {}) {
    return this.orders.filter((o) => {
      if (filter.status && o.status !== filter.status) return false;
      if (filter.authority && o.authority !== filter.authority) return false;
      if (filter.scope && o.scope !== filter.scope) return false;
      return true;
    });
  }

  autoModify(id, patch) {
    const o = this.getOrder(id);
    if (!o) throw new Error('not found');
    if (o.authority === 'owner') throw new Error('owner doctrine is never auto-modified (INV-03)');
    Object.assign(o, patch);
    return o;
  }

  retireOrder(id, actor) {
    const o = this.getOrder(id);
    if (!o) throw new Error('not found');
    if (o.authority === 'owner' && actor !== 'owner') throw new Error('owner doctrine retired only by owner (INV-03)');
    o.status = 'retired';
    return o;
  }
}

// Core Orders: owner + top standing doctrine, sorted by id (byte-stable),
// packed to <= maxTokens with a 150-token owner-forbid reserve (INV-06).
export function packCoreOrders(orders, { maxTokens = CORE_ORDERS_TOKEN_CAP } = {}) {
  const active = orders.filter((o) => o.status === 'standing' || o.status === 'contested');
  const sorted = active.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const forbid = sorted.filter((o) => o.effect === 'forbid' && o.authority === 'owner');
  const others = sorted.filter((o) => !(o.effect === 'forbid' && o.authority === 'owner'));
  const line = (o) => `- [${o.id} ${o.authority} ${o.effect}] ${o.statement} (${o.scope})`;
  const lines = [];
  const injectedIds = [];
  let tokens = 0;
  const push = (o) => {
    const l = line(o);
    const t = countTokens(l) + 1;
    if (tokens + t > maxTokens) return false;
    lines.push(l);
    tokens += t;
    injectedIds.push(o.id);
    return true;
  };
  let reserveUsed = 0;
  for (const o of forbid) {
    if (push(o)) reserveUsed += countTokens(line(o)) + 1;
    else break;
  }
  for (const o of others) push(o);
  const text = lines.join('\n');
  return { text, tokens: countTokens(text), injectedIds, reserveUsed };
}