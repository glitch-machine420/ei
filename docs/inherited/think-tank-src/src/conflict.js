// Orders conflict resolution (spec §12 checklist; INV-03).
// Authority first (owner > verified > inferred); then the more specific
// signature; then the more recently validated; `forbid` beats `prefer`.
// A genuine conflict between two OWNER Orders is surfaced, never resolved.

const AUTHORITY_RANK = { owner: 0, verified: 1, inferred: 2 };
const EFFECT_RANK = { forbid: 0, require_check: 1, prefer: 2, warn: 3 };

export function specificity(signature) {
  return String(signature || '')
    .split('|')
    .filter((s) => s && s.trim()).length;
}

function scopesOverlap(a, b) {
  if (!a || !b) return false;
  if (a === b || a === 'global' || b === 'global') return true;
  const sa = a.split(',').map((x) => x.trim());
  const sb = b.split(',').map((x) => x.trim());
  return sa.some((x) => sb.includes(x));
}

export function isGenuineOwnerConflict(a, b) {
  if (!a || !b || a.authority !== 'owner' || b.authority !== 'owner') return false;
  const effects = new Set([a.effect, b.effect]);
  const permissive = effects.has('prefer') || effects.has('require_check') || effects.has('warn');
  if (!(effects.has('forbid') && permissive)) return false;
  return scopesOverlap(a.scope, b.scope);
}

export function resolveConflicts(orders = []) {
  const owner = orders.filter((o) => o.authority === 'owner');
  const conflicts = [];
  for (let i = 0; i < owner.length; i++) {
    for (let j = i + 1; j < owner.length; j++) {
      if (isGenuineOwnerConflict(owner[i], owner[j])) {
        conflicts.push({ a: owner[i].id, b: owner[j].id, reason: 'owner forbid vs permissive on overlapping scope' });
      }
    }
  }

  const candidates = orders
    .filter((o) => o.authority !== 'owner')
    .sort((x, y) => {
      const ar = AUTHORITY_RANK[x.authority] ?? 9;
      const br = AUTHORITY_RANK[y.authority] ?? 9;
      if (ar !== br) return ar - br;
      const as = specificity(x.signature);
      const bs = specificity(y.signature);
      if (as !== bs) return bs - as;
      const av = x.validated_ms || 0;
      const bv = y.validated_ms || 0;
      if (av !== bv) return bv - av;
      return (EFFECT_RANK[x.effect] ?? 9) - (EFFECT_RANK[y.effect] ?? 9);
    });

  return { ordered: candidates, winner: candidates[0] || null, conflicts };
}