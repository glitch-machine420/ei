// Evidence handles (spec §6.4 / §6.5 / Part 4): `ev:<kind>:<id>`.
// Verification is CODE, not model: the Reconciler resolves every handle against
// the store / known sets and strips the unresolvable ones (INV-02).

export function parseHandle(handle) {
  const m = /^ev:([a-z]+):(.+)$/.exec(String(handle == null ? '' : handle));
  if (!m) return null;
  return { kind: m[1], id: m[2] };
}

export class EvidenceResolver {
  constructor({ store, cases = [], tests = [], diffs = [], vcs = [], doctrines = [], owners = [] } = {}) {
    this.store = store;
    this.cases = cases;
    this.tests = tests;
    this.diffs = diffs;
    this.vcs = vcs;
    this.doctrines = doctrines;
    this.owners = owners;
  }

  _has(kind, id) {
    if (kind === 'trace') {
      if (!this.store || typeof this.store.getEvents !== 'function') return false;
      return this.store.getEvents().some((e) => e.id === id);
    }
    const list = {
      case: this.cases,
      test: this.tests,
      diff: this.diffs,
      vcs: this.vcs,
      doctrine: this.doctrines,
      owner: this.owners,
    }[kind];
    if (!Array.isArray(list)) return false;
    return list.some((x) => (typeof x === 'string' ? x : x && x.id) === id);
  }

  resolve(handle) {
    const p = parseHandle(handle);
    if (!p) return { handle, valid: false, kind: null, id: null };
    return { handle, valid: this._has(p.kind, p.id), kind: p.kind, id: p.id };
  }

  verify(claims) {
    return verifyClaims(claims, this);
  }
}

export function verifyClaims(claims, resolver) {
  const out = [];
  const validHandles = [];
  let verified = 0;
  let unverified = 0;
  for (const c of claims || []) {
    const kept = [];
    for (const h of (c && c.evidence) || []) {
      if (resolver.resolve(h).valid) {
        kept.push(h);
        verified += 1;
        validHandles.push(h);
      } else {
        unverified += 1;
      }
    }
    out.push({ ...c, evidence: kept });
  }
  return { claims: out, verified, unverified, validHandles };
}