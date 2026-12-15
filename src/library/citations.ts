/**
 * Library citations (E4b T4) — the agent cites item ids like [lib-0001].
 *
 * E3a's evidence gate is extended here: a citation to an item that does not
 * exist, or that was not retrieved in this turn, is flagged and the final
 * message cannot pass the gate. The check is deterministic (no model judge).
 */

export interface CitationCheckResult {
  ok: boolean;
  cited: string[];
  /** Citations that do not exist in the library at all. */
  missing: string[];
  /** Citations that exist but were not retrieved by the tool in this turn. */
  notRetrieved: string[];
  problems: string[];
}

export const LIBRARY_ID_RE = /lib-\d{3,}/g;

/** Extracts item ids cited in a message, in first-seen order. */
export function extractLibraryCitations(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of String(text ?? '').matchAll(LIBRARY_ID_RE)) {
    if (!seen.has(m[0])) {
      seen.add(m[0]);
      out.push(m[0]);
    }
  }
  return out;
}

export function checkLibraryCitations(
  message: string,
  opts: { existingIds: Iterable<string>; retrievedIds: Iterable<string> },
): CitationCheckResult {
  const cited = extractLibraryCitations(message);
  if (!cited.length) return { ok: true, cited, missing: [], notRetrieved: [], problems: [] };
  const existing = new Set(opts.existingIds);
  const retrieved = new Set(opts.retrievedIds);
  const missing: string[] = [];
  const notRetrieved: string[] = [];
  const problems: string[] = [];
  for (const id of cited) {
    if (!existing.has(id)) {
      missing.push(id);
      problems.push(`citation ${id} does not exist in the library`);
    } else if (!retrieved.has(id)) {
      notRetrieved.push(id);
      problems.push(`citation ${id} was not retrieved in this turn`);
    }
  }
  return { ok: problems.length === 0, cited, missing, notRetrieved, problems };
}

/** Builds a safe citation chip label; hostile markup never survives. */
export function citationChips(message: string): { id: string; start: number; end: number }[] {
  const out: { id: string; start: number; end: number }[] = [];
  for (const m of String(message ?? '').matchAll(LIBRARY_ID_RE)) {
    const start = m.index ?? 0;
    out.push({ id: m[0], start, end: start + m[0].length });
  }
  return out;
}
