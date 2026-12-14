/**
 * Settings → Brain inspector (E3a T8).
 *
 * Counts, the record list, one record with its provenance, delete with a
 * confirmation, and snapshot export/import. Read-only in spirit: nothing here
 * creates a record, and nothing here can promote one — that needs the owner's
 * confirmation through the gate.
 */

import { deriveDna, isDnaStale } from '../brain/dna';
import { brain, brainConsent, setBrainConsent } from '../brain/instance';
import { exportSnapshot, importSnapshot, SNAPSHOT_DIR } from '../brain/snapshot';
import type { BrainRecord } from '../brain/types';
import { EiWorkspace } from '../workspace/native';

function esc(s: unknown): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export interface BrainUiState {
  notice: string;
  busy: boolean;
}

export const brainUi: BrainUiState = { notice: '', busy: false };

function statusChip(record: BrainRecord): string {
  const cls = record.status === 'active' ? 'is-ok' : record.status === 'proposed' ? '' : 'is-off';
  return `<span class="ei-chip ${cls}">${esc(record.status)}</span>`;
}

export function renderBrain(): string {
  const store = brain();
  const stats = store.stats();
  const load = store.loadState();
  const consent = brainConsent();
  const records = store.records({ includeHistory: true });
  const dna = deriveDna(store.active(), new Date().toISOString());
  const stale = isDnaStale(dna, store.active());

  const rows = records
    .map(
      (r) => `<li class="ei-provider" data-brain-row="${esc(r.id)}">
        <button class="ei-provider-main" data-brain-record="${esc(r.id)}">
          <span class="ei-provider-name">${esc(r.id)} · ${esc(r.title)}</span>
          <span class="ei-provider-meta">${esc(r.kind)} · ${esc(r.confidence)} · ${esc(r.createdBy)} · ${esc(r.updatedAt.slice(0, 10))}</span>
        </button>
        ${statusChip(r)}
      </li>`,
    )
    .join('');

  return `<div class="ei-card-head"><span class="ei-card-kicker">brain</span><span class="ei-mono">${stats.total} records</span></div>
    <div class="ei-note" data-testid="brain-consent">
      recording: <strong>${esc(consent)}</strong> ·
      <button class="ei-chip ${consent === 'granted' ? 'is-ok' : ''}" data-brain-consent="${consent === 'granted' ? 'denied' : 'granted'}">${consent === 'granted' ? 'turn recording off' : 'turn recording on'}</button>
    </div>
    ${load.corruptReason ? `<div class="ei-status" data-testid="brain-corrupt">memory is not fully trusted: ${esc(load.corruptReason)}</div>` : ''}
    <div class="ei-mono ei-muted" data-testid="brain-counts">active ${stats.active} · proposed ${stats.proposed} · deleted ${stats.deleted} · log ${stats.logLength}</div>
    <div class="ei-mono ei-muted" data-testid="brain-dna">DNA lines ${dna.lines.length}${stale ? ' · stale' : ''}</div>
    ${brainUi.notice ? `<div class="ei-status is-ok" data-testid="brain-notice">${esc(brainUi.notice)}</div>` : ''}
    ${records.length === 0
      ? '<div class="ei-note" data-testid="brain-empty">Nothing recorded yet. Memory records decisions and failures only after you confirm them.</div>'
      : `<ul class="ei-files" data-testid="brain-list">${rows}</ul>`}
    <div class="ei-actions">
      <button class="ei-btn" data-brain-refresh="1">refresh</button>
      <button class="ei-btn" data-brain-export="1">export snapshot</button>
      <button class="ei-btn" data-brain-import="1">import latest</button>
      <button class="ei-btn" data-close="1">close</button>
    </div>
    <div class="ei-note">Snapshots are hash-chained JSONL in ei-home/brain. A tampered line is quarantined, never trusted.</div>`;
}

export function renderBrainRecord(id: string): string {
  const record = brain().get(id);
  if (!record) return renderBrain();
  const prov = record.provenance;
  return `<div class="ei-card-head"><span class="ei-card-kicker">${esc(record.id)}</span><span class="ei-mono">${esc(record.status)}</span></div>
    <div class="ei-note"><strong>${esc(record.title)}</strong></div>
    <div class="ei-note" data-testid="brain-text">${esc(record.text)}</div>
    <div class="ei-mono ei-muted">kind ${esc(record.kind)} · confidence ${esc(record.confidence)}${record.unverified ? ' (unverified)' : ''} · by ${esc(record.createdBy)} · scope ${esc(record.scope)}</div>
    <div class="ei-mono ei-muted" data-testid="brain-provenance">traces: ${esc(prov.traceIds.join(', ') || 'none')}<br />evidence: ${esc(prov.evidenceRefs.join(', ') || 'none')}</div>
    ${record.supersedes ? `<div class="ei-mono ei-muted">supersedes ${esc(record.supersedes)}</div>` : ''}
    <div class="ei-actions">
      <button class="ei-btn" data-brain-back="1">back</button>
      <button class="ei-btn" data-brain-delete="${esc(record.id)}">delete…</button>
    </div>`;
}

export function renderBrainDelete(id: string): string {
  const record = brain().get(id);
  return `<div class="ei-card-head"><span class="ei-card-kicker">delete record</span></div>
    <div class="ei-note">Deleting <strong>${esc(id)}</strong> removes it from memory, from the graph and from Project DNA. This cannot be undone.</div>
    <div class="ei-note">${esc(record?.title ?? '')}</div>
    <div class="ei-actions">
      <button class="ei-btn" data-brain-back="1">keep it</button>
      <button class="ei-btn ei-btn-primary" data-brain-confirm-delete="${esc(id)}">delete</button>
    </div>`;
}

export async function exportBrainSnapshot(): Promise<string> {
  const store = brain();
  const events = store.exportEvents();
  if (!events.length) return 'nothing to export yet';
  const exportedAt = new Date().toISOString();
  const text = exportSnapshot(events, exportedAt);
  const path = `${SNAPSHOT_DIR}/snapshot-${Date.parse(exportedAt)}.jsonl`;
  try {
    await EiWorkspace.writeText({ path, content: text });
    return `exported ${events.length} events to ${path}`;
  } catch (err) {
    return `export failed: ${(err as Error).message}`;
  }
}

export async function importLatestSnapshot(): Promise<string> {
  try {
    const listing = await EiWorkspace.list({ path: SNAPSHOT_DIR });
    const files = listing.entries
      .filter((e) => !e.isDirectory && e.name.endsWith('.jsonl'))
      .map((e) => e.name)
      .sort();
    if (!files.length) return 'no snapshot found in ei-home/brain';
    const path = `${SNAPSHOT_DIR}/${files[files.length - 1]}`;
    const { text } = await EiWorkspace.readText({ path });
    const result = importSnapshot(text);
    if (!result.events.length) return `import refused: ${result.reason ?? 'no events'}`;
    brain().replaceEvents(result.events);
    return result.ok
      ? `imported ${result.events.length} events from ${path}`
      : `imported ${result.events.length} events; ${result.quarantined.length} line(s) quarantined (${result.reason})`;
  } catch (err) {
    return `import failed: ${(err as Error).message}`;
  }
}

export function setBrainConsentFromUi(value: 'granted' | 'denied'): void {
  setBrainConsent(value);
  brainUi.notice = value === 'granted' ? 'recording on' : 'recording off';
}
