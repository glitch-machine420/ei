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
