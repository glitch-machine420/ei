import { applyHunks, makeDiff } from './diff';
import type { FileDiff, ProposedWrite } from './types';
import type { Workspace } from './workspace';

/**
 * The write gate. A model can only *propose* a file change. Nothing touches the
 * workspace until the owner approves the exact hunk diff that is shown. Reject
 * writes nothing. This is also the only place a proposed write is applied, so
 * E2's SECURITY_VIOLATION check has a single choke point.
 */
export class WriteGate {
  private proposals = new Map<string, ProposedWrite>();
  private seq = 0;

  constructor(private readonly workspace: Workspace) {}

  propose(path: string, content: string): ProposedWrite {
    const before = this.workspace.read(path);
    const diff: FileDiff = makeDiff(path, before, content);
    const id = `w-${++this.seq}`;
    const p: ProposedWrite = { id, diff, status: 'proposed' };
    this.proposals.set(id, p);
    return p;
  }

  get(id: string): ProposedWrite | undefined {
    return this.proposals.get(id);
  }

  /** Applies exactly the hunks the owner saw. Throws if the file drifted. */
  approve(id: string): ProposedWrite {
    const p = this.require(id);
    if (p.status !== 'proposed') throw new Error(`write ${id} already ${p.status}`);
    const current = this.workspace.read(p.diff.path);
    if ((current ?? '') !== p.diff.before) {
      throw new Error('file changed after the diff was produced; re-propose the change');
    }
    const result = applyHunks(p.diff.before, p.diff.hunks);
    this.workspace.write(p.diff.path, result);
    p.status = 'approved';
    p.decidedAt = new Date().toISOString();
    return p;
  }

  reject(id: string): ProposedWrite {
    const p = this.require(id);
    if (p.status !== 'proposed') throw new Error(`write ${id} already ${p.status}`);
    p.status = 'rejected';
    p.decidedAt = new Date().toISOString();
    return p;
  }

  pending(): ProposedWrite[] {
    return [...this.proposals.values()].filter((p) => p.status === 'proposed');
  }

  private require(id: string): ProposedWrite {
    const p = this.proposals.get(id);
    if (!p) throw new Error(`unknown write ${id}`);
    return p;
  }
}
