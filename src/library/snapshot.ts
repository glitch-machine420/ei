/**
 * Library snapshot (E4a T5) — reuses the E3 hash-chained JSONL code.
 *
 * Lines are written by exportSnapshot/importSnapshot from src/brain/snapshot.ts
 * (same v/prev/event/hash chain and canonical hashing). Each item is stored as
 * a pseudo-event; one meta event carries folders/tier map/settings. Import
 * verifies the chain and quarantines bad lines, leaving the good prefix usable
 * (fail-open).
 */

import type { Workspace } from '../agent/workspace';
import { exportSnapshot, importSnapshot } from '../brain/snapshot';
import type { BrainEvent } from '../brain/types';
import { normalizeState } from './store';
import type { LibraryItem, LibraryState } from './types';

export const LIBRARY_SNAPSHOT_DIR = 'ei-home/library';

interface LibraryMetaEvent {
  __libraryMeta: true;
  folders: LibraryState['folders'];
  meta: LibraryState['meta'];
}

function stateToEvents(state: LibraryState): BrainEvent[] {
  const events: unknown[] = state.items.map((item, i) => ({
    seq: i + 1,
    ts: new Date(item.addedAt).toISOString(),
    type: 'propose',
    record: item,
  }));
  const metaEvent: LibraryMetaEvent = {
    __libraryMeta: true,
    folders: state.folders,
    meta: state.meta,
  };
  events.push({
    seq: state.items.length + 1,
    ts: new Date(state.items[0]?.addedAt ?? 0).toISOString(),
    type: 'propose',
    record: metaEvent,
  });
  return events as BrainEvent[];
}

export function exportLibrarySnapshot(state: LibraryState, exportedAt: string): string {
  return exportSnapshot(stateToEvents(state), exportedAt);
}

export interface LibrarySnapshotImport {
  state: LibraryState | null;
  quarantined: string[];
  ok: boolean;
  reason: string | null;
}

export function importLibrarySnapshot(text: string, now = Date.now()): LibrarySnapshotImport {
  const result = importSnapshot(text);
  const items: LibraryItem[] = [];
  let folders: LibraryState['folders'] = [];
  let meta: LibraryState['meta'] | null = null;
  for (const ev of result.events) {
    const rec = (ev as unknown as { record?: Record<string, unknown> }).record;
    if (!rec) continue;
    if (rec.__libraryMeta) {
      const m = rec as unknown as LibraryMetaEvent;
      if (Array.isArray(m.folders)) folders = m.folders;
      if (m.meta && typeof m.meta === 'object') meta = m.meta;
    } else if (typeof rec.url === 'string' && typeof rec.canonicalUrl === 'string') {
      items.push(rec as unknown as LibraryItem);
    }
  }
  if (!result.events.length) {
    return { state: null, quarantined: result.quarantined, ok: false, reason: result.reason ?? 'no events' };
  }
  const rawState = { items, folders, meta: meta ?? { lastFolderId: 'fold-0001', tierMap: {}, metadataOnly: false, schemaVersion: 2 } };
  const state = normalizeState(rawState as LibraryState, now);
  return { state, quarantined: result.quarantined, ok: result.ok, reason: result.reason };
}

export function writeLibrarySnapshot(
  workspace: Workspace,
  state: LibraryState,
  exportedAt: string,
): { path: string; bytes: number } {
  const name = `snapshot-${Date.parse(exportedAt) || Date.now()}.jsonl`;
  const path = `${LIBRARY_SNAPSHOT_DIR}/${name}`;
  const text = exportLibrarySnapshot(state, exportedAt);
  workspace.write(path, text);
  return { path, bytes: text.length };
}
