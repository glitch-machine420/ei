// Doctrine engine (spec §6.8): state machine, counters, shadow evaluation,
// confidence, audit (INV-05), decay. Engine-created doctrine needs 2 corroborating
// events to reach probation and 3 shadow-evaluated events to stand (>=5 total);
// owner confirmation is the fast path. Owner doctrine is never auto-modified
// (INV-03) — conflicts are flagged.

import { DoctrineLint } from './orders.js';
import { canCreateDoctrine } from './trust.js';

export const TTL_MS = 60 * 24 * 3600 * 1000;
export const STATES = ['candidate', 'probation', 'standing', 'contested', 'stale', 'retired'];

export function confidence(r) {
  return (r.corroborated + 1) / (r.corroborated + 2 * r.contradicted + 2);
}

export function effectDowngrade(effect) {
  if (effect === 'forbid') return 'require_check';
  if (effect === 'prefer') return 'warn';
  return 'warn';
}

export { DoctrineLint };

export class DoctrineEngine {
  constructor({ store, clock, ttlMs = TTL_MS } = {}) {
    this.store = store;
    this.clock = clock;
    this.ttlMs = ttlMs;
    this._seq = 0;
  }

  _rows(name) {
    return this.store.transaction((s) => s._t(name));
  }

  _audit(d, from, to, reason, evidence = [], actor = 'engine') {
    const rows = this._rows('tt_audit');
    rows.push({
      id: 'a' + (rows.length + 1),
      doctrine_id: d.id,
      from_status: from,
      to_status: to,
      reason,
      evidence: JSON.stringify(evidence || []),
      actor,
      ts_ms: this.clock.wallMs(),
    });
  }

  createCandidate({
    statement,
    scope,
    signature,
    effect = 'warn',
    authority = 'inferred',
    evidence = [],
    trust = 'tool_trusted',
    modelScope = null,
    trigger_re = null,
    untrustedText = '',
    monoMs,
  } = {}) {
    if (!canCreateDoctrine(trust)) return { ok: false, reason: 'trust ' + trust + ' may not create doctrine' };
    const lint = DoctrineLint(statement, { authority, evidence, untrustedText });
    if (!lint.ok) return { ok: false, reason: 'lint: ' + lint.reason };
    const now = monoMs != null ? monoMs : this.clock.monoMs();
    this._seq += 1;
    const status = authority === 'owner' ? 'standing' : 'candidate';
    const d = {
      id: 'D' + this._seq,
      statement,
      scope,
      signature,
      trigger_re,
      effect,
      authority,
      status,
      corroborated: 0,
      contradicted: 0,
      shadow_flags: 0,
      shadow_hits: 0,
      model_scope: modelScope,
      created_ms: now,
      validated_ms: now,
      expires_ms: null,
      version: 1,
      min_trust: trust,
      conflictFlag: false,
      _tasks: new Set(),
      _corrSinceContest: 0,
    };
    this._rows('tt_doctrine').push(d);
    this._audit(d, null, status, authority === 'owner' ? 'owner doctrine created standing' : 'case filer proposed; lint passed', evidence, authority === 'owner' ? 'owner' : 'engine');
    return { ok: true, doctrine: d };
  }

  recordOutcome({
    id,
    taskId,
    sessionId,
    monoMs,
    triggerMatched = false,
    behavior = 'none',
    outcome = 'neutral',
    evidenceHandle = null,
    ownerCorrection = false,
    ownerWrong = false,
  } = {}) {
    const d = this.get(id);
    if (!d) return { changed: false, reason: 'not found' };
    if (d.status === 'retired') return { changed: false, reason: 'retired' };
    if (d._tasks.has(taskId)) return { changed: false, reason: 'not independent' };

    const now = monoMs != null ? monoMs : this.clock.monoMs();
    let corr = false;
    let contra = false;
    if (ownerWrong) contra = true;
    else if (triggerMatched) {
      if (behavior === 'avoided' && (outcome === 'failure' || ownerCorrection)) corr = true;
      else if (behavior === 'recommended' && outcome === 'success_verified') corr = true;
      else if (behavior === 'avoided' && outcome === 'success_verified') contra = true;
      else if (behavior === 'recommended' && (outcome === 'failure' || ownerCorrection)) contra = true;
    }

    const from = d.status;
    if (corr) {
      d.corroborated += 1;
      d.validated_ms = now;
      if (d.status === 'contested') d._corrSinceContest += 1;
    }
    if (contra) d.contradicted += 1;

    // Shadow evaluation runs only while probation (spec §6.8).
    if (d.status === 'probation' && triggerMatched) {
      d.shadow_flags += 1;
      if (outcome === 'failure' || ownerCorrection) d.shadow_hits += 1;
    }

    d._tasks.add(taskId);
    const to = this._transition(d, { corr, contra, ownerWrong, now });
    d.status = to;
    this._audit(d, from, to, 'outcome recorded', [evidenceHandle], 'engine');
    return { changed: true, doctrine: d, transition: to !== from, corr, contra };
  }

  _transition(d, { corr, contra, ownerWrong }) {
    if (d.authority === 'owner') {
      if (d.contradicted >= 3) d.conflictFlag = true;
      return d.status; // owner doctrine never auto-changes (INV-03)
    }
    switch (d.status) {
      case 'candidate':
        if (d.corroborated >= 2 && d.contradicted === 0) return 'probation';
        return 'candidate';
      case 'probation':
        if (d.contradicted >= 2) return 'retired';
        if (
          d.corroborated >= 3 &&
          d.contradicted === 0 &&
          d.shadow_flags >= 3 &&
          d.shadow_flags > 0 &&
          d.shadow_hits / d.shadow_flags >= 0.6
        ) {
          return 'standing';
        }
        return 'probation';
      case 'standing':
        if (contra) return 'contested';
        return 'standing';
      case 'contested':
        if (d.contradicted >= 2) return 'retired';
        if (d._corrSinceContest >= 2) return 'standing';
        return 'contested';
      case 'stale':
        if (corr) return 'probation';
        return 'stale';
      default:
        return d.status;
    }
  }

  confirmOwner(id, { actor = 'owner', monoMs } = {}) {
    if (actor !== 'owner') throw new Error('only the owner may confirm');
    const d = this.get(id);
    if (!d) return null;
    const from = d.status;
    d.authority = 'owner';
    d.status = 'standing';
    d.validated_ms = monoMs != null ? monoMs : this.clock.monoMs();
    this._audit(d, from, 'standing', 'owner confirmed', [], 'owner');
    return d;
  }

  ownerWrong(id, { monoMs } = {}) {
    const d = this.get(id);
    if (!d) return null;
    const from = d.status;
    d.contradicted += 1;
    d.status = 'retired';
    d.validated_ms = monoMs != null ? monoMs : this.clock.monoMs();
    this._audit(d, from, 'retired', 'owner marked Wrong', [], 'owner');
    return d;
  }

  ownerExpire(id, { monoMs } = {}) {
    const d = this.get(id);
    if (!d) return null;
    const from = d.status;
    d.status = 'retired';
    d.expires_ms = monoMs != null ? monoMs : this.clock.monoMs();
    this._audit(d, from, 'retired', 'owner expired', [], 'owner');
    return d;
  }

  decay({ nowMono, activeModel } = {}) {
    const now = nowMono != null ? nowMono : this.clock.monoMs();
    const changed = [];
    for (const d of this._rows('tt_doctrine')) {
      if (d.authority === 'owner') continue;
      if (d.status === 'retired' || d.status === 'stale') continue;
      const staleByAge = now - d.validated_ms > this.ttlMs;
      const staleByModel = activeModel != null && d.model_scope != null && d.model_scope !== activeModel;
      if (staleByAge || staleByModel) {
        const from = d.status;
        d.status = 'stale';
        this._audit(d, from, 'stale', staleByModel ? 'model_scope mismatch' : 'TTL expired', [], 'engine');
        changed.push(d.id);
      }
    }
    return changed;
  }

  get(id) {
    return this._rows('tt_doctrine').find((d) => d.id === id) || null;
  }

  list(filter = {}) {
    return this._rows('tt_doctrine').filter((d) => !filter.status || d.status === filter.status);
  }

  audit(id) {
    return this._rows('tt_audit')
      .filter((a) => a.doctrine_id === id)
      .map((a) => ({ ...a, evidence: JSON.parse(a.evidence || '[]') }));
  }

  stats() {
    const by = {};
    for (const d of this._rows('tt_doctrine')) by[d.status] = (by[d.status] || 0) + 1;
    return by;
  }
}