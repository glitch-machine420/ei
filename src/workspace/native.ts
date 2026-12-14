import { registerPlugin } from '@capacitor/core';

export interface RootInfo {
  selected: boolean;
  uri?: string;
  kind?: 'internal' | 'external';
  name?: string;
  writable?: boolean;
  reason?: string;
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

export interface EiWorkspacePluginApi {
  pickRoot(): Promise<RootInfo>;
  getRoot(): Promise<RootInfo>;
  forgetRoot(): Promise<void>;
  initHome(): Promise<{ path: string; subfolders: string[] }>;
  list(options: { path: string }): Promise<{ path: string; entries: WorkspaceEntry[] }>;
  readText(options: { path: string }): Promise<{ path: string; text: string }>;
  writeText(options: { path: string; content: string }): Promise<{ path: string; bytes: number }>;
  mkdir(options: { path: string }): Promise<{ path: string }>;
  rename(options: { path: string; name: string }): Promise<{ path: string; name: string }>;
  copy(options: { from: string; to: string; copyId?: string }): Promise<{ cancelled: boolean; bytes: number }>;
  cancelCopy(): Promise<void>;
  delete(options: { path: string }): Promise<{ deleted: boolean; path: string }>;
  trash(options: { path: string }): Promise<{ trashed: boolean; to?: string; path: string }>;
  addListener(
    event: 'copyProgress',
    cb: (p: CopyProgress) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

export const EiWorkspace = registerPlugin<EiWorkspacePluginApi>('EiWorkspace');

// Test hook: lets the verified device harness call the same bridge the UI uses
// (there is no other way to prove native path rejection from the outside).
if (typeof window !== 'undefined') {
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
