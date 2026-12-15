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
import { esc } from '../core/escape';

export interface BrainUiState {
  notice: string;
  busy: boolean;
}

export const brainUi: BrainUiState = { notice: '', busy: false };

function dayLabel(iso: string): string {
  const d = new Date(Date.parse(iso));
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const now = new Date();
  if (day(d) === day(now)) return 'today';
  if (day(now) - day(d) === 86400000) return 'yesterday';
  return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}`;
}

function whoLabel(createdBy: string): string {
  return createdBy === 'owner' ? 'confirmed by you' : 'proposed by "e"i';
}

function humanEvidence(ref: string): string {
  if (ref.startsWith('file:')) return ref.slice(5).split('#')[0];
  if (ref.startsWith('trace:')) {
    const id = ref.slice(6);
    const m = /(\d{8})(\d{4})/.exec(id.replace(/[^0-9]/g, ''));
    return m ? `a recorded run (${m[2].slice(0, 2)}:${m[2].slice(2, 4)})` : 'a recorded run';
  }
  if (ref.startsWith('test:')) return `test ${ref.slice(5)}`;
  if (ref.startsWith('commit:')) return `commit ${ref.slice(7, 14)}`;
  return ref;
}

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
          <span class="ei-provider-name">${esc(r.title)}</span>
          <span class="ei-provider-meta">${esc(r.id)} · ${esc(r.kind)} · ${esc(r.confidence)} · ${esc(whoLabel(r.createdBy))} · ${esc(dayLabel(r.updatedAt))}</span>
        </button>
        ${statusChip(r)}
      </li>`,
    )
    .join('');

  return `<div class="ei-card-head"><span class="ei-card-kicker">brain</span><span class="ei-mono">${stats.total} records</span></div>
    <div class="ei-set-row" data-testid="brain-consent">
      <span class="ei-set-lbl">Memory recording is ${consent === 'granted' ? 'on' : 'off'}<small>only decisions and failures you confirm are kept</small></span>
      <button class="ei-switch ${consent === 'granted' ? 'is-on' : ''}" role="switch" aria-checked="${consent === 'granted'}" aria-label="memory recording" data-brain-consent="${consent === 'granted' ? 'denied' : 'granted'}"><i></i></button>
    </div>
    ${load.corruptReason ? `<div class="ei-status is-err" data-testid="brain-corrupt">Some saved memory couldn't be read safely, so it is left out below. The readable records are shown.</div>` : ''}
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
    <div class="ei-note">Snapshots are signed, line by line — a damaged line is skipped, never trusted.</div>`;
}

export function renderBrainRecord(id: string): string {
  const record = brain().get(id);
  if (!record) return renderBrain();
  const prov = record.provenance;
  const evidence = prov.evidenceRefs.length
    ? 'evidence: ' + prov.evidenceRefs.map(humanEvidence).join(' · ')
    : 'evidence: none recorded';
  return `<div class="ei-card-head"><span class="ei-card-kicker">${esc(record.id)} · ${esc(record.kind)} · ${esc(record.confidence)}</span><span class="ei-mono">${esc(record.status)}</span></div>
    <div class="ei-note"><strong>${esc(record.title)}</strong></div>
    <div class="ei-note" data-testid="brain-text" style="font-family:var(--serif);font-size:14.5px;line-height:1.7;color:var(--fg)">${esc(record.text)}</div>
    <div class="ei-mono ei-muted">${esc(whoLabel(record.createdBy))} · ${esc(dayLabel(record.createdAt))}${record.unverified ? ' · not yet verified' : ''}</div>
    <div class="ei-mono ei-muted" data-testid="brain-provenance" style="margin-top:8px">${esc(evidence)}</div>
    ${record.supersedes ? `<div class="ei-mono ei-muted">supersedes ${esc(record.supersedes)}</div>` : ''}
    <div class="ei-actions">
      <button class="ei-btn" data-brain-back="1">back</button>
      <button class="ei-btn" data-brain-delete="${esc(record.id)}">delete…</button>
    </div>`;
}

export function renderBrainDelete(id: string): string {
  return `<div class="ei-card-head"><span class="ei-card-kicker">delete memory</span></div>
    <p style="font-family:var(--serif);font-size:16px;line-height:1.6">Delete this memory? It will also leave Project DNA. This can't be undone.</p>
    <p class="ei-note">This box ignores taps outside it — use back or keep it to cancel.</p>
    <div class="ei-actions">
      <button class="ei-btn ei-btn-ghost" data-brain-back="1">keep it</button>
      <button class="ei-btn ei-btn-danger" data-brain-confirm-delete="${esc(id)}">delete</button>
    </div>`;
}

export async function exportBrainSnapshot(): Promise<string> {
  const store = brain();
  const events = store.exportEvents();
  if (!events.length) return 'Nothing to export yet.';
  const exportedAt = new Date().toISOString();
  const text = exportSnapshot(events, exportedAt);
  const path = `${SNAPSHOT_DIR}/snapshot-${Date.parse(exportedAt)}.jsonl`;
  try {
    await EiWorkspace.writeText({ path, content: text });
    return `Saved a backup copy (${events.length} entries).`;
  } catch (err) {
    return 'That backup could not be saved. Please try again.';
  }
}

export async function importLatestSnapshot(): Promise<string> {
  try {
    const listing = await EiWorkspace.list({ path: SNAPSHOT_DIR });
    const files = listing.entries
      .filter((e) => !e.isDirectory && e.name.endsWith('.jsonl'))
      .map((e) => e.name)
      .sort();
    if (!files.length) return 'No backup found yet.';
    const path = `${SNAPSHOT_DIR}/${files[files.length - 1]}`;
    const { text } = await EiWorkspace.readText({ path });
    const result = importSnapshot(text);
    if (!result.events.length) return "That backup couldn't be read, so nothing changed.";
    brain().replaceEvents(result.events);
    return result.ok
      ? `Imported ${result.events.length} entries from the latest backup.`
      : `Imported ${result.events.length} entries; ${result.quarantined.length} damaged line${result.quarantined.length === 1 ? '' : 's'} skipped.`;
  } catch (err) {
    return "That backup couldn't be read, so nothing changed.";
  }
}

export function setBrainConsentFromUi(value: 'granted' | 'denied'): void {
  setBrainConsent(value);
  brainUi.notice = value === 'granted' ? 'Memory recording is on' : 'Memory recording is off';
}
