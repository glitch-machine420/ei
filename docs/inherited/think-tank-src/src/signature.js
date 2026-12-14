// Situation signature (spec §6.1): kind | tool | family | provider_model | phase.
// FNV-1a 32-bit hashes the signature for the index. Normalization is idempotent (PR1).

export const KINDS = ['edit', 'create', 'delete', 'refactor', 'debug', 'shell', 'research', 'config', 'git', 'other'];
export const TOOLS = ['fs_write', 'fs_delete', 'shell', 'net', 'git', 'none'];
export const FAMILIES = ['web', 'kotlin_java', 'python', 'config_json', 'markdown', 'binary', 'other'];
export const PHASES = ['plan', 'act', 'verify'];

export function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str == null ? '' : str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}

export function buildSignature({ kind, tool, family, providerModel, phase } = {}) {
  return [kind, tool, family, providerModel, phase]
    .map((p) => (p == null ? '' : String(p)))
    .join('|');
}

// Canonical form: exactly five pipe-separated, trimmed fields. Idempotent.
export function normalizeSignature(sig) {
  const parts = String(sig == null ? '' : sig).split('|');
  const out = [];
  for (let i = 0; i < 5; i++) out.push((parts[i] || '').trim());
  return out.join('|');
}

export function sigHash(sig) {
  return fnv1a32(normalizeSignature(sig));
}

// Backoff match level (spec §6.1): 0 = all five, 1 = drop provider_model,
// 2 = also drop family, 3 = also drop tool. Returns -1 when kind or phase differ.
export function matchLevel(a, b) {
  const pa = normalizeSignature(a).split('|');
  const pb = normalizeSignature(b).split('|');
  if (pa[0] !== pb[0]) return -1;
  if (pa[4] !== pb[4]) return -1;
  if (pa[1] !== pb[1]) return 3;
  if (pa[2] !== pb[2]) return 2;
  if (pa[3] !== pb[3]) return 1;
  return 0;
}