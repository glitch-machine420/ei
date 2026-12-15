import { normalizeInsideRoot } from './pathscope';

export interface Workspace {
  readonly root: string;
  read(rel: string): string | null;
  write(rel: string, content: string): void;
  remove(rel: string): void;
  list(): string[];
}

/**
 * In-memory workspace for E1. E2 swaps in the SAF-backed implementation; the
 * interface and the scope enforcement are the parts that must not change.
 */
export class MemoryWorkspace implements Workspace {
  readonly root: string;
  private files = new Map<string, string>();

  constructor(root = '/workspace', seed: Record<string, string> = {}) {
    this.root = root;
    for (const [p, c] of Object.entries(seed)) this.files.set(normalizeInsideRoot(root, p), c);
  }

  read(rel: string): string | null {
    return this.files.get(normalizeInsideRoot(this.root, rel)) ?? null;
  }

  write(rel: string, content: string): void {
    this.files.set(normalizeInsideRoot(this.root, rel), content);
  }

  remove(rel: string): void {
    this.files.delete(normalizeInsideRoot(this.root, rel));
  }

  list(): string[] {
    return [...this.files.keys()].map((p) => p.slice(this.root.length + 1)).sort();
  }

  snapshot(): Record<string, string> {
    return Object.fromEntries(this.list().map((p) => [p, this.files.get(`${this.root}/${p}`)!]));
  }
}

/**
 * G1 item 2: every run starts from a FRESH workspace seeded from the native
 * root snapshot. Reusing one singleton across runs let files written by an
 * earlier (root-less) run flush into a later run's root; a fresh instance
 * per run makes cross-session pollution structurally impossible.
 */
export function seededWorkspace(seed: Record<string, string>, root = '/workspace'): MemoryWorkspace {
  return new MemoryWorkspace(root, seed);
}

export interface FlushDiff {
  writes: Array<{ path: string; content: string }>;
  deletes: string[];
}

/** Pure diff: what in `snapshot` differs from `seed` (writes), and what vanished (deletes). */
export function diffAgainstSeed(
  snapshot: Record<string, string>,
  seed: ReadonlyMap<string, string>,
): FlushDiff {
  const writes: FlushDiff['writes'] = [];
  for (const [path, content] of Object.entries(snapshot)) {
    if (seed.get(path) !== content) writes.push({ path, content });
  }
  const deletes: string[] = [];
  for (const path of seed.keys()) {
    if (!(path in snapshot)) deletes.push(path);
  }
  return { writes, deletes };
}
