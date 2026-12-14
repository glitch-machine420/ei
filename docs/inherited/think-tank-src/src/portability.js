// Portability (spec §6.12 / G15 / G21 / G24): export/import with hash
// verification, forget cascade with tombstone, and no secrets in exports.

import { fnv1a32, normalizeSignature } from './signature.js';
import { redactDeep, looksSecret } from './redaction.js';
import { DoctrineLint } from './orders.js';
/* sd_memory.v1: new records travel in the SAME export bundle, with their own
 * hash, so Think Tank keeps one portability path (spec §Appendix A). */
import { exportMemory, importMemory } from '../../sd-memory/export-import.js';

const DATA_TABLES = ['tt_event', 'tt_outcome', 'tt_doctrine', 'tt_doctrine_event', 'tt_audit', 'tt_lens_run', 'tt_dissent', 'tt_owner_signal', 'tt_suggestion', 'tt_hypothesis', 'tt_budget_ledger', 'tt_case'];

function clone(o) {
  return JSON.parse(JSON.stringify(o, (k, v) => (k === '_tasks' ? undefined : v)));
}

function normStatement(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

export function exportAll(store, { nowMs = 0 } = {}) {
  const body = {
    version: 1,
    exported_ms: nowMs,
    doctrine: store._t('tt_doctrine').map(clone),
    orders: store._t('tt_doctrine').filter((d) => d.authority === 'owner').map(clone),
    cases: store._t('tt_case').map(clone),
    ledger: store._t('tt_budget_ledger').map(clone),
    memory: exportMemory(store, { nowMs }),
  };
  const redacted = redactDeep(body);
  if (looksSecret(JSON.stringify(redacted))) throw new Error('export contains a secret');
  const hash = fnv1a32(JSON.stringify(redacted));
  return { ...redacted, hash };
}

export function importAll(store, data) {
  if (!data || typeof data !== 'object') return { ok: false, reason: 'not an object' };
  const { hash, ...body } = data;
  if (hash != null && fnv1a32(JSON.stringify(body)) !== hash) return { ok: false, reason: 'hash mismatch' };
  let imported = 0;
  let rejected = 0;
  for (const d of body.doctrine || []) {
    const evidence = d.evidence && d.evidence.length ? d.evidence : ['ev:import:x'];
    const lint = DoctrineLint(d.statement, { authority: d.authority || 'inferred', evidence });
    if (!lint.ok) {
      rejected += 1;
      continue;
    }
    const rec = clone(d);
    delete rec._tasks;
    rec.status = d.authority === 'owner' ? 'standing' : 'candidate';
    store._t('tt_doctrine').push(rec);
    imported += 1;
  }
  for (const c of body.cases || []) store._t('tt_case').push(clone(c));
  for (const r of body.ledger || []) store._t('tt_budget_ledger').push(clone(r));

  // sd_memory.v1 records: hash-verified, validated, cascade-aware.
  let memory = { ok: true, imported: 0, skipped: 0, rejected: 0, stripped_links: 0 };
  if (body.memory) {
    memory = importMemory(store, body.memory);
    if (!memory.ok) return { ok: false, reason: 'memory:' + memory.reason };
    imported += memory.imported;
    rejected += memory.rejected;
  }
  return { ok: true, imported, rejected, memory };
}

function removeWhere(store, table, pred) {
  const rows = store._t(table);
  for (let i = rows.length - 1; i >= 0; i--) if (pred(rows[i])) rows.splice(i, 1);
}

export function forgetDoctrine(store, id, { deleteSource = false } = {}) {
  const rows = store._t('tt_doctrine');
  const idx = rows.findIndex((d) => d.id === id);
  if (idx < 0) return { ok: false, reason: 'not found' };
  const d = rows[idx];
  const norm = normStatement(d.statement);
  store._t('tt_tombstone').push({ id, statement: norm, ts_ms: 0 });
  rows.splice(idx, 1);
  removeWhere(store, 'tt_doctrine_event', (r) => r.doctrine_id === id);
  removeWhere(store, 'tt_audit', (r) => r.doctrine_id === id);
  removeWhere(store, 'tt_suggestion', (r) => norm && normStatement(r.statement) === norm);
  if (deleteSource) {
    removeWhere(store, 'tt_case', (r) => r.doctrine_id === id || (r.evidence || []).includes('ev:doctrine:' + id));
    removeWhere(store, 'tt_event', (r) => (r.payload || '').includes(id));
  }
  return { ok: true, id };
}

export function forgetCascadeCheck(store, id) {
  const norm = normStatement((store._t('tt_doctrine').find((d) => d.id === id) || {}).statement || '');
  let orphans = 0;
  orphans += store._t('tt_doctrine_event').filter((r) => r.doctrine_id === id).length;
  orphans += store._t('tt_audit').filter((r) => r.doctrine_id === id).length;
  orphans += store._t('tt_suggestion').filter((r) => norm && normStatement(r.statement) === norm).length;
  return { orphans };
}

export function forgetEverything(store) {
  for (const t of DATA_TABLES) store._t(t).length = 0;
  store._t('tt_tombstone').push({ id: 'all', statement: '', ts_ms: 0 });
  return { ok: true };
}