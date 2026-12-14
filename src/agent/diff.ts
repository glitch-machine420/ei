import type { FileDiff, Hunk } from './types';

/** Line diff with a small LCS table. Deterministic; no dependencies. */
export function diffLines(before: string, after: string): Hunk[] {
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  const n = a.length;
  const m = b.length;

  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  type Edit = { kind: ' ' | '-' | '+'; text: string };
  const edits: Edit[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      edits.push({ kind: ' ', text: a[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      edits.push({ kind: '-', text: a[i] });
      i++;
    } else {
      edits.push({ kind: '+', text: b[j] });
      j++;
    }
  }
  while (i < n) edits.push({ kind: '-', text: a[i++] });
  while (j < m) edits.push({ kind: '+', text: b[j++] });

  // No changes at all: one empty context hunk so the UI can still show the file.
  if (edits.every((e) => e.kind === ' ')) {
    return [{ oldStart: 1, oldLines: n, newStart: 1, newLines: m, lines: edits.map((e) => ` ${e.text}`) }];
  }

  // Group edits into hunks with up to 3 lines of context.
  const CTX = 3;
  const changeIdx = edits.map((e, idx) => (e.kind === ' ' ? -1 : idx)).filter((x) => x >= 0);
  const ranges: [number, number][] = [];
  for (const idx of changeIdx) {
    const start = Math.max(0, idx - CTX);
    const end = Math.min(edits.length - 1, idx + CTX);
    const last = ranges[ranges.length - 1];
    if (last && start <= last[1] + 1) last[1] = end;
    else ranges.push([start, end]);
  }

  const hunks: Hunk[] = [];
  for (const [start, end] of ranges) {
    let oldNo = 1;
    let newNo = 1;
    for (let k = 0; k < start; k++) {
      if (edits[k].kind !== '+') oldNo++;
      if (edits[k].kind !== '-') newNo++;
    }
    const oldStart = oldNo;
    const newStart = newNo;
    let oldCount = 0;
    let newCount = 0;
    const lines: string[] = [];
    for (let k = start; k <= end; k++) {
      const e = edits[k];
      lines.push(`${e.kind}${e.text}`);
      if (e.kind !== '+') oldCount++;
      if (e.kind !== '-') newCount++;
    }
    hunks.push({ oldStart, oldLines: oldCount, newStart, newLines: newCount, lines });
  }
  return hunks;
}

export function makeDiff(path: string, before: string | null, after: string): FileDiff {
  const b = before ?? '';
  return {
    path,
    before: b,
    after,
    hunks: diffLines(b, after),
    created: before === null,
  };
}

/**
 * Applies a diff's hunks to the original text. The write gate applies exactly
 * what the owner saw, never the model's prose.
 */
export function applyHunks(before: string, hunks: Hunk[]): string {
  const src = before === '' ? [] : before.split('\n');
  const out: string[] = [];
  let cursor = 0; // 0-based index into src
  for (const hunk of hunks) {
    const start = hunk.oldStart - 1;
    if (start < cursor) throw new Error('overlapping hunks');
    while (cursor < start) out.push(src[cursor++]);
    for (const line of hunk.lines) {
      const kind = line[0];
      const text = line.slice(1);
      if (kind === ' ' || kind === '-') {
        if (src[cursor] !== text) {
          throw new Error(`hunk mismatch at line ${cursor + 1}: expected ${JSON.stringify(text)}`);
        }
        if (kind === ' ') out.push(text);
        cursor++;
      } else if (kind === '+') {
        out.push(text);
      } else {
        throw new Error(`bad hunk line: ${line}`);
      }
    }
  }
  while (cursor < src.length) out.push(src[cursor++]);
  return out.join('\n');
}
