import { evaluateDod, dodHeadline, type VerificationResult } from './dod';
import { MODE_POLICY, canProposeWrites } from './modes';
import type { ProviderAdapter } from './providers/provider';
import { TraceRecorder } from './traces';
import type { EvidenceEvent, Mode, RunState } from './types';
import { WriteGate } from './writegate';
import { SecurityViolation } from './pathscope';
import type { Workspace } from './workspace';
import { shadowForRun } from '../context/runtime';
import { shadowEnabled } from '../context/flags';
import {
  isToolFailure,
  wrapToolResultUntrusted,
  type LibrarySearchInput,
  type LibraryToolFailure,
  type LibraryToolOutput,
} from '../library/tools';

export interface RunDeps {
  provider: ProviderAdapter;
  workspace: Workspace;
  traces: TraceRecorder;
  verify: (ws: Workspace) => VerificationResult;
  persist?: (state: RunState) => void;
  now?: () => string;
  /** `legacy` is the fallback runtime: no plan card, same write gate. */
  runtime?: 'graph' | 'legacy';
  /** Flagged E4b hook: read-only library_search tool, if the library is wired. */
  librarySearch?: (input: LibrarySearchInput) => LibraryToolOutput | LibraryToolFailure;
}

/**
 * One agent run. The loop is deliberately explicit: plan → owner approval →
 * proposed writes → owner approval per hunk → machine verification → checklist.
 * There is no path that applies a write without a recorded approval, and no
 * path that reports "done" without every checklist item carrying evidence.
 */
export class AgentRun {
  readonly gate: WriteGate;
  readonly events: EvidenceEvent[] = [];
  private verification: VerificationResult | null = null;
  private seq = 0;

  constructor(
    public state: RunState,
    private readonly deps: RunDeps,
  ) {
    this.gate = new WriteGate(deps.workspace);
  }

  static create(task: string, mode: Mode, deps: RunDeps): AgentRun {
    const now = deps.now?.() ?? new Date().toISOString();
    return new AgentRun(
      {
        id: `run-${now.replace(/\D/g, '').slice(0, 14)}`,
        task,
        mode,
        phase: 'idle',
        planStatus: 'none',
        messages: [{ role: 'user', text: task }],
        writes: [],
        dod: evaluateDod([], null),
        statusLine: 'not started',
      },
      deps,
    );
  }

  async start(): Promise<RunState> {
    // Shadow mode is additive: it may log a v2 payload, never change what is sent.
    // G1 item 4: with the shadow flag off (the default) the assembler never
    // runs at all — no wasted work, no surprise payload logging.
    if (shadowEnabled()) {
      shadowForRun(this.state, { workspace: this.deps.workspace, traces: this.deps.traces });
    }
    this.state.phase = 'running';
    this.state.statusLine = 'asking the provider for a plan…';
    this.deps.traces.record('provider.request', 'agent', {
      provider: this.deps.provider.id,
      mode: this.state.mode,
      task: this.state.task,
    });
    const reply = await this.deps.provider.respond({ task: this.state.task, mode: this.state.mode });
    this.deps.traces.record('provider.response', 'agent', {
      provider: this.deps.provider.id,
      chars: reply.message.length,
    });
    this.state.messages.push({ role: 'assistant', text: reply.message });
    this.state.plan = reply.plan;
    this.state.planWrites = reply.writes ?? [];
    // E4b flagged tool hook: only provider-declared tool calls are considered,
    // and only the read-only library_search tool is executed. Untrusted page
    // text is never parsed as a tool call.
    if (this.deps.librarySearch && Array.isArray(reply.toolCalls) && reply.toolCalls.length) {
      const results: NonNullable<RunState['toolResults']> = [];
      const retrieved = new Set<string>();
      for (const call of reply.toolCalls) {
        if (call?.name !== 'library_search') continue;
        const input = (call.args ?? {}) as unknown as LibrarySearchInput;
        this.deps.traces.record('tool.call', 'agent', { tool: 'library_search', query: typeof input.query === 'string' ? input.query : null });
        const out = this.deps.librarySearch(input);
        if (isToolFailure(out)) {
          results.push({ tool: 'library_search', untrusted: true, text: `<untrusted source="library_search">${JSON.stringify({ error: out.error })}</untrusted>` });
          this.deps.traces.record('tool.result', 'agent', { tool: 'library_search', ok: false });
        } else {
          const ids = out.results.map((r) => r.id);
          for (const id of ids) retrieved.add(id);
          results.push({ tool: 'library_search', untrusted: true, text: wrapToolResultUntrusted(out), itemIds: ids });
          this.deps.traces.record('tool.result', 'agent', { tool: 'library_search', count: ids.length, tokens: out.tokens });
        }
      }
      if (results.length) {
        this.state.toolResults = results;
        this.state.retrievedIds = [...retrieved];
      }
    }
    if (!reply.plan) {
      this.state.phase = 'done';
      this.state.statusLine = 'answered — no plan or writes were proposed';
      this.sync();
      return this.state;
    }
    if (this.deps.runtime === 'legacy') {
      // Fallback runtime: skip the plan card and go straight to the same gate.
      if (canProposeWrites(this.state.mode)) {
        this.state.writes = this.state.planWrites.map((w) => this.gate.propose(w.path, w.content));
      }
      this.state.phase = this.state.writes.length ? 'awaiting_write' : 'done';
      this.sync();
      return this.state;
    }
    if (!MODE_POLICY[this.state.mode].planGate) {
      // Modes without a plan gate (ask) answer immediately: the plan card
      // would authorise nothing, since these modes propose no writes.
      this.state.phase = 'done';
      this.state.statusLine = 'answered — this mode needs no plan approval';
      this.sync();
      return this.state;
    }
    this.state.phase = 'awaiting_plan';
    this.state.statusLine = 'plan ready — waiting for your approval';
    this.sync();
    return this.state;
  }

  approvePlan(): RunState {
    if (this.state.phase !== 'awaiting_plan') throw new Error('no plan is awaiting approval');
    this.state.planStatus = 'approved';
    this.addEvent('plan-approved', this.state.plan?.title);

    if (canProposeWrites(this.state.mode)) {
      const writes = this.state.planWrites ?? [];
      try {
        this.state.writes = writes.map((w) => this.gate.propose(w.path, w.content));
      } catch (err) {
        if (err instanceof SecurityViolation) {
          this.deps.traces.record('write.gate', 'system', { blocked: err.code, path: err.path }, 'blocked');
          this.state.phase = 'blocked';
          this.state.statusLine = `blocked — ${err.message}`;
          this.sync();
          return this.state;
        }
        throw err;
      }
    }
    this.state.phase = this.state.writes.length ? 'awaiting_write' : 'done';
    this.sync();
    return this.state;
  }

  rejectPlan(): RunState {
    if (this.state.phase !== 'awaiting_plan') throw new Error('no plan is awaiting approval');
    this.state.planStatus = 'rejected';
    this.addEvent('plan-rejected', this.state.plan?.title);
    this.state.phase = 'rejected';
    this.state.statusLine = 'plan rejected — nothing was changed';
    this.sync();
    return this.state;
  }

  approveWrite(id: string): RunState {
    const proposed = this.gate.get(id);
    if (!proposed) throw new Error(`unknown write ${id}`);
    this.gate.approve(id);
    this.addEvent('diff-approved', proposed.diff.path);
    this.deps.traces.record('write.gate', 'user', { decision: 'approve', path: proposed.diff.path });

    this.verification = this.deps.verify(this.deps.workspace);
    this.addEvent(this.verification.ok ? 'check-pass' : 'check-fail', this.verification.detail);
    this.state.writes = this.state.writes.map((w) => this.gate.get(w.id) ?? w);
    this.state.phase = this.gate.pending().length ? 'awaiting_write' : 'done';
    this.sync();
    return this.state;
  }

  rejectWrite(id: string): RunState {
    const proposed = this.gate.get(id);
    if (!proposed) throw new Error(`unknown write ${id}`);
    this.gate.reject(id);
    this.addEvent('diff-rejected', proposed.diff.path);
    this.deps.traces.record('write.gate', 'user', { decision: 'reject', path: proposed.diff.path });
    this.state.writes = this.state.writes.map((w) => this.gate.get(w.id) ?? w);
    this.state.phase = 'rejected';
    this.state.statusLine = 'change rejected — the workspace is unchanged';
    this.sync();
    return this.state;
  }

  private addEvent(type: EvidenceEvent['type'], detail?: string): void {
    this.events.push({
      id: `ev-${++this.seq}`,
      type,
      at: new Date().toISOString(),
      detail,
    });
  }

  private sync(): void {
    this.state.dod = evaluateDod(this.events, this.verification, {
      requirePlan: this.deps.runtime !== 'legacy' && MODE_POLICY[this.state.mode].planGate,
    });
    if (this.state.phase === 'done' && this.state.mode !== 'ask') {
      this.state.statusLine = dodHeadline(this.state.dod);
    } else if (this.state.phase === 'rejected' || this.state.phase === 'blocked') {
      // Keep the explicit reason: a rejected or blocked run must never read as
      // a generic checklist summary.
    } else if (this.state.phase === 'awaiting_write') {
      const pending = this.gate.pending().length;
      this.state.statusLine = `${pending} change(s) awaiting your review — nothing applied yet`;
    }
    this.deps.persist?.(this.state);
  }
}
