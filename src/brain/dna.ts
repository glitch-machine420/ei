/**
 * Project DNA — derived, never hand-edited (spec §4.3).
 *
 * Six sections built from active principle decisions and constraints. Every line
 * carries the ids of its source records; regeneration is deterministic; a line
 * is stale when a source record changed after the DNA was generated.
 */

import { createHash } from './hash';
import type { BrainRecord } from './types';

export type DnaSection = 'Purpose' | 'Goals' | 'Architecture' | 'UX Principles' | 'Technology' | 'Constraints';

export const DNA_SECTIONS: DnaSection[] = [
  'Purpose',
  'Goals',
  'Architecture',
  'UX Principles',
  'Technology',
  'Constraints',
];

export interface DnaLine {
  section: DnaSection;
  text: string;
  sourceIds: string[];
  /** True when a source record changed after this DNA was generated. */
  stale: boolean;
}

export interface ProjectDna {
  generatedAt: string;
  /** Hash of the source records the DNA was built from. */
  sourceHash: string;
  lines: DnaLine[];
  stale: boolean;
}

/** Keywords that route a record into a section. Purpose is the fallback. */
const SECTION_HINTS: { section: DnaSection; words: RegExp }[] = [
  { section: 'Goals', words: /\b(goal|aim|target|north star|metric)\b/i },
  { section: 'Architecture', words: /\b(architecture|module|layer|plugin|store|pipeline|boundary)\b/i },
  { section: 'UX Principles', words: /\b(ux|ui|interface|honest|copy|label|screen|tap|owner sees)\b/i },
  { section: 'Technology', words: /\b(typescript|kotlin|capacitor|vite|android|gradle|bm25|jsonl|keystore)\b/i },
];

function sectionFor(record: BrainRecord): DnaSection {
  if (record.kind === 'constraint') return 'Constraints';
  const hay = `${record.title} ${record.text} ${record.tags.join(' ')}`;
  for (const hint of SECTION_HINTS) if (hint.words.test(hay)) return hint.section;
  return 'Purpose';
}

function sourceSignature(records: BrainRecord[]): string {
  const parts = records
    .map((r) => `${r.id}|${r.updatedAt}|${r.status}|${r.title}|${r.text}`)
    .sort()
    .join('\n');
  return createHash(parts);
}

export function deriveDna(records: BrainRecord[], generatedAt: string): ProjectDna {
  const sources = records
    .filter((r) => r.status === 'active' && (r.kind === 'constraint' || (r.kind === 'decision' && r.principle)))
    .sort((a, b) => (a.id === b.id ? 0 : a.id < b.id ? -1 : 1));

  const lines: DnaLine[] = sources.map((record) => ({
    section: sectionFor(record),
    text: record.kind === 'constraint' ? record.text : record.title,
    sourceIds: [record.id],
    stale: false,
  }));
  // Deterministic order: section order, then text, then ids.
  lines.sort((a, b) => {
    const s = DNA_SECTIONS.indexOf(a.section) - DNA_SECTIONS.indexOf(b.section);
    if (s !== 0) return s;
    if (a.text !== b.text) return a.text.localeCompare(b.text);
    return a.sourceIds.join(',').localeCompare(b.sourceIds.join(','));
  });

  return {
    generatedAt,
    sourceHash: sourceSignature(sources),
    lines,
    stale: false,
  };
}

/** A DNA is stale when the source set it was built from has moved on. */
export function isDnaStale(dna: ProjectDna, records: BrainRecord[]): boolean {
  const current = records
    .filter((r) => r.status === 'active' && (r.kind === 'constraint' || (r.kind === 'decision' && r.principle)))
    .sort((a, b) => (a.id === b.id ? 0 : a.id < b.id ? -1 : 1));
  return sourceSignature(current) !== dna.sourceHash;
}

/** Forget cascade: remove the lines a deleted record was the only source of. */
export function forgetFromDna(dna: ProjectDna, id: string): ProjectDna {
  const lines = dna.lines
    .map((line) => ({ ...line, sourceIds: line.sourceIds.filter((s) => s !== id) }))
    .filter((line) => line.sourceIds.length > 0);
  return { ...dna, lines, stale: true };
}
