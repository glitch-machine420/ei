/**
 * Composer helpers (E4b T3): @folder mention scoping, "Attach from Library",
 * and "Ask agent with these" handoff from Library selection to Spark.
 */

import type { LibraryFolder, LibraryItem } from './types';

export interface FolderScopes {
  mentioned: LibraryFolder[];
  remaining: string;
}

/** Finds @Name mentions matching a folder (case-insensitive, single token). */
export function parseFolderMentions(text: string, folders: LibraryFolder[]): FolderScopes {
  const mentioned: LibraryFolder[] = [];
  const seen = new Set<string>();
  const byName = new Map(folders.map((f) => [f.name.toLowerCase(), f]));
  const re = /(^|\s)@([A-Za-z0-9_-]+(?:\s+[A-Za-z0-9_-]+)*?)(?=\s|$)/g;
  const src = String(text ?? '');
  for (const m of src.matchAll(re)) {
    const token = m[2].trim();
    const folder = byName.get(token.toLowerCase());
    if (folder && !seen.has(folder.id)) {
      mentioned.push(folder);
      seen.add(folder.id);
    }
  }
  // Also match simple @Name tokens even with punctuation.
  for (const m of src.matchAll(/@([A-Za-z0-9_-]+)/g)) {
    const folder = byName.get(m[1].toLowerCase());
    if (folder && !seen.has(folder.id)) {
      mentioned.push(folder);
      seen.add(folder.id);
    }
  }
  return { mentioned, remaining: src };
}

export interface AskSelection {
  ids: string[];
  createdAt: number;
}

let pendingAsk: AskSelection | null = null;

export function setAskWithSelection(ids: string[]): void {
  const clean = ids.filter((id) => typeof id === 'string' && /^lib-\d+$/.test(id));
  pendingAsk = clean.length ? { ids: [...new Set(clean)], createdAt: Date.now() } : null;
}

export function takeAskWithSelection(): AskSelection | null {
  const v = pendingAsk;
  pendingAsk = null;
  return v;
}

export function peekAskWithSelection(): AskSelection | null {
  return pendingAsk;
}

let attachedItems: string[] = [];

export function setAttachedFromLibrary(ids: string[]): void {
  attachedItems = [...new Set(ids.filter((id) => /^lib-\d+$/.test(id)))];
}

export function getAttachedFromLibrary(): string[] {
  return [...attachedItems];
}

/**
 * Builds the task text sent to the agent with explicit, delimited library
 * scope metadata. The actual page text stays in the untrusted tool result; this
 * is only the owner's selection.
 */
export function buildScopedTask(task: string, scope: { folderIds?: string[]; attachedIds?: string[] }): string {
  const parts: string[] = [];
  if (scope.folderIds?.length) parts.push(`folders=${scope.folderIds.join(',')}`);
  if (scope.attachedIds?.length) parts.push(`attached=${scope.attachedIds.join(',')}`);
  if (!parts.length) return task;
  return `${task}\n\n[library scope: ${parts.join('; ')}]`;
}

/** Converts a library item to a compact attachment chip description. */
export function attachmentChips(items: LibraryItem[], ids: string[]): { id: string; label: string }[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return ids
    .map((id) => {
      const it = byId.get(id);
      if (!it) return null;
      return { id, label: `${it.domain} · ${it.title ?? it.id}` };
    })
    .filter((x): x is { id: string; label: string } => Boolean(x));
}
