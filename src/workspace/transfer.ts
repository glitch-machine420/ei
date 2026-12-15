/**
 * Pure rules for copy/move. The native plugin does the I/O; these functions
 * decide what is allowed, what to do about a name collision, and how to
 * describe the result. Keeping them pure makes the conflict and scope rules
 * testable without a device.
 */
import { assertWorkspaceRelative } from './native';

export type ConflictChoice = 'ask' | 'overwrite' | 'cancel';

export interface ConflictDecision {
  proceed: boolean;
  overwrite: boolean;
  /** Shown to the owner when the operation is refused or needs a decision. */
  reason: string;
}

/** Joins a folder and a name into a workspace-relative path and validates it. */
export function joinRel(dir: string, name: string): string {
  if (!name || name.includes('/') || name.includes('\\') || name === '.' || name === '..') {
    throw new Error(`SECURITY_VIOLATION: bad name "${name}"`);
  }
  const rel = dir ? `${dir}/${name}` : name;
  return assertWorkspaceRelative(rel);
}

export function baseName(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] ?? path;
}

export function parentDir(path: string): string {
  const parts = path.split('/');
  parts.pop();
  return parts.join('/');
}

/**
 * Both ends of a transfer must be inside the workspace root, and a folder may
 * never be copied into itself or into its own subtree (that would recurse
 * forever and could destroy the source as it goes).
 */
export function assertTransferScope(from: string, to: string, fromIsDirectory = false): void {
  assertWorkspaceRelative(from);
  assertWorkspaceRelative(to);
  if (from === to) throw new Error('source and destination are the same path');
  if (fromIsDirectory && to.startsWith(`${from}/`)) {
    throw new Error('a folder cannot be copied into itself');
  }
}

/** Decides what happens when the destination name already exists. */
export function resolveConflict(
  destinationExists: boolean,
  choice: ConflictChoice,
): ConflictDecision {
  if (!destinationExists) return { proceed: true, overwrite: false, reason: '' };
  if (choice === 'overwrite') return { proceed: true, overwrite: true, reason: '' };
  if (choice === 'cancel') return { proceed: false, overwrite: false, reason: 'cancelled' };
  return { proceed: false, overwrite: false, reason: 'that name already exists here' };
}

export function humanBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export interface TransferSummaryInput {
  mode: 'copy' | 'move';
  bytes: number;
  durationMs: number;
  to: string;
  cancelled?: boolean;
}

export function summarizeTransfer(i: TransferSummaryInput): string {
  if (i.cancelled) return `${i.mode} cancelled after ${humanBytes(i.bytes)} — nothing was left behind`;
  const secs = (i.durationMs / 1000).toFixed(i.durationMs < 10000 ? 1 : 0);
  return `${i.mode === 'move' ? 'moved' : 'copied'} ${humanBytes(i.bytes)} to ${i.to} in ${secs}s`;
}

/** Progress percentage that never divides by zero and never exceeds 100. */
export function percentOf(done: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.floor((done / total) * 100)));
}
