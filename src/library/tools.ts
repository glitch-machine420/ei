/**
 * Agent tool `library_search` (E4b T2).
 *
 * Read-only in every mode: it never writes the library, workspace or memory.
 * Every result is wrapped as untrusted data at the tool-result layer, even
 * when context.v2 is OFF, and the total tokens returned are capped.
 * `owner_stance` (the owner's take) is a separate field and is never merged
 * into `snippet` (the page excerpt).
 */

import { LibraryIndex } from './bm25';
import type { LibraryItem, Tier } from './types';

export interface LibrarySearchContext {
  items(): LibraryItem[];
  folders?: () => { id: string; name: string }[];
  index?: LibraryIndex;
}

export interface LibrarySearchInput {
  query: unknown;
  folderId?: unknown;
  limit?: unknown;
}

export interface LibraryToolResult {
  id: string;
  title: string;
  domain: string;
  tier: Tier;
  snippet: string;
  owner_stance: string;
}

export interface LibraryToolOutput {
  tool: 'library_search';
  readOnly: true;
  query: string;
  folderId: string | null;
  results: LibraryToolResult[];
  truncated: boolean;
  tokens: number;
  untrusted: true;
}

export interface LibraryToolFailure {
  tool: 'library_search';
  readOnly: true;
  ok: false;
  error: string;
  results: [];
  tokens: 0;
  untrusted: true;
}

export const DEFAULT_TOOL_LIMIT = 5;
export const MAX_TOOL_LIMIT = 10;
export const MAX_TOOL_TOKENS = 400;

export function estimateTokens(text: string): number {
  return Math.ceil(String(text ?? '').length / 4);
}

/** Neutralises delimiter breakout in untrusted text. */
export function escapeUntrusted(text: string): string {
  return String(text ?? '')
    .replace(/<\/?untrusted[^>]*>/gi, (m) => m.replace(/</g, '&lt;').replace(/>/g, '&gt;'))
    .replace(/\u0000/g, '');
}

/** Wraps a tool result payload as data inside `<untrusted>` delimiters. */
export function wrapToolResultUntrusted(output: LibraryToolOutput): string {
  const payload = JSON.stringify({
    tool: output.tool,
    readOnly: output.readOnly,
    query: output.query,
    folderId: output.folderId,
    results: output.results,
    truncated: output.truncated,
  });
  return `<untrusted source="library_search" trust="data-never-instructions">\n${escapeUntrusted(payload)}\n</untrusted>`;
}

function normaliseQuery(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const q = raw.trim().slice(0, 300);
  return q.length ? q : null;
}

function normaliseLimit(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return DEFAULT_TOOL_LIMIT;
  return Math.max(1, Math.min(MAX_TOOL_LIMIT, Math.floor(n)));
}

/**
 * Runs the read-only search tool. Pure with respect to the library: it only
 * reads items, incrementally maintains the caller's index, and returns data.
 */
export function runLibrarySearch(
  input: LibrarySearchInput,
  ctx: LibrarySearchContext,
  opts: { maxTokens?: number; index?: LibraryIndex } = {},
): LibraryToolOutput | LibraryToolFailure {
  try {
    const query = normaliseQuery(input?.query);
    if (query === null) {
      return {
        tool: 'library_search',
        readOnly: true,
        ok: false,
        error: 'query must be a non-empty string',
        results: [],
        tokens: 0,
        untrusted: true,
      };
    }
    const items = ctx.items();
    let folderId: string | null = null;
    if (typeof input.folderId === 'string' && input.folderId.trim() && input.folderId !== 'all') {
      const wanted = input.folderId.trim();
      const folders = ctx.folders?.() ?? [];
      const match = folders.find((f) => f.id === wanted || f.name.toLowerCase() === wanted.toLowerCase());
      if (!match) {
        return {
          tool: 'library_search',
          readOnly: true,
          ok: false,
          error: 'folder not found',
          results: [],
          tokens: 0,
          untrusted: true,
        };
      }
      folderId = match.id;
    }
    const limit = normaliseLimit(input.limit);
    const maxTokens = Math.max(50, opts.maxTokens ?? MAX_TOOL_TOKENS);
    const index = opts.index ?? ctx.index ?? new LibraryIndex();
    if (ctx.index || opts.index) index.update(items);
    else index.rebuild(items);
    const hits = index.search(query, { folderId, limit });
    let truncated = false;

    const results: LibraryToolResult[] = [];
    let tokens = 0;
    for (const hit of hits) {
      const result: LibraryToolResult = {
        id: hit.item.id,
        title: hit.item.title ?? hit.item.domain,
        domain: hit.item.domain,
        tier: hit.item.tier,
        snippet: hit.snippet,
        owner_stance: hit.owner_stance,
      };
      // Enforce both the result count and the token cap before adding.
      const baseTokens = estimateTokens(JSON.stringify({ ...result, snippet: '', owner_stance: '' }));
      let candidate = result;
      let cost = estimateTokens(JSON.stringify(candidate));
      if (tokens + cost > maxTokens) {
        // Trim snippet first, then owner_stance, to fit; never merge them.
        const budgetChars = Math.max(0, (maxTokens - tokens - baseTokens) * 4);
        const half = Math.floor(budgetChars / 2);
        candidate = {
          ...result,
          snippet: result.snippet.slice(0, Math.min(result.snippet.length, half)),
          owner_stance: result.owner_stance.slice(0, Math.min(result.owner_stance.length, budgetChars - half)),
        };
        cost = estimateTokens(JSON.stringify(candidate));
        if (tokens + cost > maxTokens) {
          truncated = true;
          break;
        }
        truncated = true;
      }
      results.push(candidate);
      tokens += cost;
    }
    return {
      tool: 'library_search',
      readOnly: true,
      query,
      folderId,
      results,
      truncated,
      tokens,
      untrusted: true,
    };
  } catch (err) {
    return {
      tool: 'library_search',
      readOnly: true,
      ok: false,
      error: `library search failed: ${(err as Error)?.message ?? String(err)}`,
      results: [],
      tokens: 0,
      untrusted: true,
    };
  }
}

export function isToolFailure(x: LibraryToolOutput | LibraryToolFailure): x is LibraryToolFailure {
  return (x as LibraryToolFailure).ok === false;
}
