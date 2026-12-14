/**
 * Portable brain snapshot — hash-chained JSONL (docs/ei/BRAIN_SPEC.md §8).
 *
 * Each line is one event plus `prev` (the previous line's hash) and `hash`
 * (sha256 of the canonical line without `hash`). Import verifies the chain and
 * quarantines a bad segment instead of refusing the whole file: the good prefix
 * loads, the rest is reported. A tampered snapshot therefore leaves a usable
 * brain, which is the fail-open rule.
 */

import type { Workspace } from '../agent/workspace';
import { canonicalJson, sha256Hex } from './hash';
import type { BrainEvent } from './types';

export const SNAPSHOT_DIR = 'ei-home/brain';
export const SNAPSHOT_VERSION = 1;

export interface SnapshotLine {
  v: number;
  prev: string;
  event: BrainEvent;
  hash: string;
}

export interface SnapshotImport {
  events: BrainEvent[];
  /** Raw lines that failed verification, kept aside rather than trusted. */
  quarantined: string[];
  ok: boolean;
  reason: string | null;
}

function lineHash(line: Omit<SnapshotLine, 'hash'>): string {
  return sha256Hex(canonicalJson(line));
}

export function exportSnapshot(events: BrainEvent[], exportedAt: string): string {
  let prev = 'genesis';
  const lines: string[] = [];
  for (const event of events) {
    const body: Omit<SnapshotLine, 'hash'> = { v: SNAPSHOT_VERSION, prev, event };
    const hash = lineHash(body);
    lines.push(JSON.stringify({ ...body, hash }));
    prev = hash;
  }
  // A trailer line records the count and time without pretending to be an event.
  const trailer = { v: SNAPSHOT_VERSION, prev, exportedAt, count: events.length };
  lines.push(JSON.stringify({ ...trailer, hash: sha256Hex(canonicalJson(trailer)) }));
  return `${lines.join('\n')}\n`;
}

export function importSnapshot(text: string): SnapshotImport {
  const events: BrainEvent[] = [];
  const quarantined: string[] = [];
  let prev = 'genesis';
  let reason: string | null = null;

  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    let parsed: SnapshotLine & { count?: number; exportedAt?: string };
    try {
      parsed = JSON.parse(raw);
    } catch {
      quarantined.push(raw);
      reason = reason ?? `line ${i + 1} is not JSON`;
      continue;
    }
    const { hash, ...body } = parsed;
    if (typeof hash !== 'string' || lineHash(body as Omit<SnapshotLine, 'hash'>) !== hash) {
      quarantined.push(raw);
      reason = reason ?? `line ${i + 1} failed its hash`;
      continue;
    }
    if (body.prev !== prev) {
      quarantined.push(raw);
      reason = reason ?? `line ${i + 1} does not chain to the previous line`;
      continue;
    }
    prev = hash;
    if (body.event) events.push(body.event);
  }

  return { events, quarantined, ok: quarantined.length === 0, reason };
}

/** Writes a snapshot through the existing scoped workspace layer. */
export function writeSnapshot(
  workspace: Workspace,
  events: BrainEvent[],
  exportedAt: string,
): { path: string; bytes: number; sha256: string } {
  const name = `snapshot-${Date.parse(exportedAt) || Date.now()}.jsonl`;
  const path = `${SNAPSHOT_DIR}/${name}`;
  const text = exportSnapshot(events, exportedAt);
  workspace.write(path, text);
  return { path, bytes: text.length, sha256: sha256Hex(text) };
}

export function readSnapshot(workspace: Workspace, path: string): SnapshotImport | null {
  const text = workspace.read(path);
  if (text === null) return null;
  return importSnapshot(text);
}
