import { registerPlugin } from '@capacitor/core';
import { EI_DEBUG } from '../core/debug';

export interface RootInfo {
  selected: boolean;
  uri?: string;
  kind?: 'internal' | 'external';
  name?: string;
  writable?: boolean;
  reason?: string;
  /** Direct children of the chosen folder, capped; -1 when it could not be counted. */
  entryCount?: number;
  /** True when the SAF tree uri points at the volume itself. */
  volumeRoot?: boolean;
}

export interface WorkspaceEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  lastModified: number;
}

export interface CopyProgress {
  copyId: string;
  bytes: number;
  total: number;
  percent: number;
}

export type CopyStateName = 'copying' | 'paused' | 'resumed' | 'conflict' | 'done' | 'cancelled' | 'failed';

export interface CopyState {
  copyId: string;
  state: CopyStateName;
  bytes: number;
  total: number;
  conflict?: boolean;
  to?: string;
  name?: string;
}

export interface TrashEntry {
  id: string;
  name: string;
  kind: 'file' | 'directory';
  bytes: number;
  originalPath: string;
  trashedAt: number;
  indexed: boolean;
}

export interface EiWorkspacePluginApi {
  pickRoot(): Promise<RootInfo>;
  getRoot(): Promise<RootInfo>;
  inspectRoot(): Promise<RootInfo>;
  rootAvailable(): Promise<{ available: boolean }>;
  forgetRoot(): Promise<void>;
  initHome(): Promise<{ path: string; subfolders: string[] }>;
  list(options: { path: string }): Promise<{ path: string; entries: WorkspaceEntry[] }>;
  readText(options: { path: string }): Promise<{ path: string; text: string }>;
  writeText(options: { path: string; content: string }): Promise<{ path: string; bytes: number }>;
  mkdir(options: { path: string }): Promise<{ path: string }>;
  rename(options: { path: string; name: string }): Promise<{ path: string; name: string }>;
  copy(options: {
    from: string;
    to: string;
    copyId?: string;
    overwrite?: boolean;
    move?: boolean;
  }): Promise<{ cancelled: boolean; bytes: number; to?: string; moved?: boolean }>;
  cancelCopy(): Promise<void>;
  delete(options: { path: string }): Promise<{ deleted: boolean; path: string }>;
  trash(options: { path: string }): Promise<{
    trashed: boolean;
    id: string;
    kind: 'file' | 'directory';
    to: string;
    path: string;
  }>;
  trashList(): Promise<{ entries: TrashEntry[] }>;
  restore(options: { id: string; to?: string }): Promise<{ restored: boolean; id: string; to: string }>;
  purge(options: { id: string; confirm: boolean }): Promise<{ purged: boolean; id: string }>;
  addListener(event: 'copyProgress', cb: (p: CopyProgress) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(event: 'copyState', cb: (p: CopyState) => void): Promise<{ remove: () => Promise<void> }>;
  /** Twin-build only; rejects with EUNSUPPORTED in a release build. */
  debugSimulateUnavailable(options: { seconds: number }): Promise<{ available: boolean; seconds: number }>;
}

export const EiWorkspace = registerPlugin<EiWorkspacePluginApi>('EiWorkspace');

/**
 * Device test hook. There is no other way to prove native path rejection or the
 * pause path from outside the WebView, so the twin build exposes the bridge on
 * window. The build flag is a compile-time constant: in a release bundle this
 * whole block is dead code and the name never reaches the JS bundle
 * (`tests/release-hooks.test.ts` fails if it does).
 */
if (EI_DEBUG && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__eiWorkspace = EiWorkspace;
}

/**
 * Client-side guard, mirroring the native segment check. Defence in depth: a
 * malicious or buggy call is stopped here too, before it reaches the bridge.
 */
export function assertWorkspaceRelative(path: string): string {
  if (typeof path !== 'string' || path.length === 0) throw new Error('SECURITY_VIOLATION: empty path');
  if (path.startsWith('/')) throw new Error('SECURITY_VIOLATION: absolute path');
  if (path.includes('\\')) throw new Error('SECURITY_VIOLATION: backslash separator');
  if (path.includes('\0')) throw new Error('SECURITY_VIOLATION: nul byte');
  // Percent-encoded separators/traversal are never a legitimate document name
  // in ei and have historically bypassed naive filters.
  if (/%2e|%2f|%5c/i.test(path)) throw new Error('SECURITY_VIOLATION: encoded traversal');
  for (const seg of path.split('/')) {
    if (seg === '..') throw new Error('SECURITY_VIOLATION: escapes root');
  }
  return path;
}
