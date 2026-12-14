// Invariant matrix auto-generation (spec §9.6): the matrix is DERIVED from test
// files by scanning for INV-01..INV-12 markers. The build fails if any invariant
// has no passing test (no marker).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const INVARIANTS = Array.from({ length: 12 }, (_, i) => 'INV-' + String(i + 1).padStart(2, '0'));

export function buildMatrix(testDir) {
  let files = [];
  try {
    files = readdirSync(testDir).filter((f) => f.endsWith('.test.mjs'));
  } catch {
    files = [];
  }
  const matrix = {};
  for (const inv of INVARIANTS) matrix[inv] = [];
  for (const f of files) {
    const txt = readFileSync(join(testDir, f), 'utf8');
    for (const inv of INVARIANTS) if (txt.includes(inv)) matrix[inv].push(f);
  }
  const missing = INVARIANTS.filter((i) => matrix[i].length === 0);
  return { matrix, missing, ok: missing.length === 0 };
}