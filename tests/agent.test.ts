import { describe, expect, it } from 'vitest';
import { applyHunks, diffLines, makeDiff } from '../src/agent/diff';
import { WriteGate } from '../src/agent/writegate';
import { MemoryWorkspace } from '../src/agent/workspace';
import { SecurityViolation, normalizeInsideRoot } from '../src/agent/pathscope';
import { dodHeadline, evaluateDod, isGreen } from '../src/agent/dod';
import { AgentRun } from '../src/agent/runloop';
import { MockProvider } from '../src/agent/providers/mock';
import { TraceRecorder, MemoryTraceSink } from '../src/agent/traces';
import { saveSession, loadSession, type SessionStorage } from '../src/agent/session';
import { DEFAULT_FLAGS } from '../src/core/config';
import { selectRuntime } from '../src/agent/runtime';
import { selectEffort, EFFORT_PROFILES } from '../src/agent/effort';
import { buildAnthropicRequest, buildGeminiRequest, buildOpenAiRequest, authHeaders } from './fixtures/requests';
import type { VerificationResult } from '../src/agent/dod';

function deps(over: Partial<ConstructorParameters<typeof AgentRun>[1]> = {}) {
  const workspace = new MemoryWorkspace('/workspace');
  return {
    provider: new MockProvider(),
    workspace,
    traces: new TraceRecorder('granted'),
    verify: (ws: MemoryWorkspace): VerificationResult =>
      ws.read('hello.txt') === 'hello from ei\n'
        ? { ok: true, detail: 'content matches expected greeting' }
        : { ok: false, detail: 'greeting missing or wrong' },
    ...over,
  };
}

describe('diff', () => {
  it('round-trips an edit through hunks', () => {
    const before = 'a\nb\nc\nd\ne\nf\ng\nh';
    const after = 'a\nb\nC\nd\ne\nf\ng\nH';
    const hunks = diffLines(before, after);
    expect(applyHunks(before, hunks)).toBe(after);
  });

  it('handles a brand new file', () => {
    const d = makeDiff('x.txt', null, 'one\ntwo\n');
    expect(d.created).toBe(true);
    expect(applyHunks('', d.hunks)).toBe('one\ntwo\n');
  });

  it('refuses to apply a hunk that no longer matches', () => {
    const d = makeDiff('x.txt', 'old\n', 'new\n');
    expect(() => applyHunks('drifted\n', d.hunks)).toThrow(/mismatch/);
  });
});

describe('write gate', () => {
  it('applies exactly the approved diff', () => {
    const ws = new MemoryWorkspace('/workspace', { 'a.txt': 'one\ntwo\n' });
    const gate = new WriteGate(ws);
    const p = gate.propose('a.txt', 'one\ntwo\nthree\n');
    gate.approve(p.id);
    expect(ws.read('a.txt')).toBe('one\ntwo\nthree\n');
  });

  it('writes nothing on reject', () => {
    const ws = new MemoryWorkspace('/workspace', { 'a.txt': 'one\n' });
    const gate = new WriteGate(ws);
    const p = gate.propose('a.txt', 'changed\n');
    gate.reject(p.id);
    expect(ws.read('a.txt')).toBe('one\n');
    expect(gate.get(p.id)?.status).toBe('rejected');
  });

  it('blocks traversal before any proposal exists', () => {
    const ws = new MemoryWorkspace('/workspace');
    const gate = new WriteGate(ws);
    expect(() => gate.propose('../escape.txt', 'nope\n')).toThrow(SecurityViolation);
    expect(gate.pending()).toEqual([]);
    expect(ws.list()).toEqual([]);
  });

  it('rejects a file that changed after the diff was produced', () => {
    const ws = new MemoryWorkspace('/workspace', { 'a.txt': 'one\n' });
    const gate = new WriteGate(ws);
    const p = gate.propose('a.txt', 'two\n');
    ws.write('a.txt', 'drifted\n');
    expect(() => gate.approve(p.id)).toThrow(/changed after/);
  });
});

describe('path scope', () => {
  it.each(['../x', 'a/../../x', '/etc/passwd', 'a\\..\\b', 'x\0y', '.'])('rejects %s', (p) => {
    expect(() => normalizeInsideRoot('/root', p)).toThrow(SecurityViolation);
  });

  it('accepts nested relative paths', () => {
    expect(normalizeInsideRoot('/root', 'a/b/c.txt')).toBe('/root/a/b/c.txt');
  });
});

describe('definition of done', () => {
  it('is not green from intent alone', () => {
    const items = evaluateDod([], null);
    expect(isGreen(items)).toBe(false);
    expect(items.find((i) => i.id === 'verify')?.status).toBe('unverified');
    expect(dodHeadline(items)).toMatch(/not done/);
  });

  it('stays unproven when a write applied but nothing verified it', () => {
    const items = evaluateDod(
      [
        { id: 'ev-1', type: 'plan-approved', at: '' },
        { id: 'ev-2', type: 'diff-approved', at: '' },
      ],
      null,
    );
    expect(isGreen(items)).toBe(false);
    expect(items.find((i) => i.id === 'verify')?.status).toBe('unverified');
  });

  it('is green only with every item proven', () => {
    const items = evaluateDod(
      [
        { id: 'ev-1', type: 'plan-approved', at: '' },
        { id: 'ev-2', type: 'diff-approved', at: '' },
        { id: 'ev-3', type: 'check-pass', at: '' },
      ],
      { ok: true, detail: 'checked' },
    );
    expect(isGreen(items)).toBe(true);
  });

  it('marks a rejected change as failed, not green', () => {
    const items = evaluateDod(
      [
        { id: 'ev-1', type: 'plan-approved', at: '' },
        { id: 'ev-2', type: 'diff-rejected', at: '' },
      ],
      null,
    );
    expect(items.find((i) => i.id === 'write')?.status).toBe('fail');
    expect(isGreen(items)).toBe(false);
  });
});

describe('agent run', () => {
  it('goes plan → gate → verified done in build mode', async () => {
    const d = deps();
    const run = AgentRun.create('make a greeting', 'build', d);
    await run.start();
    expect(run.state.phase).toBe('awaiting_plan');

    run.approvePlan();
    expect(run.state.phase).toBe('awaiting_write');
    expect(d.workspace.list()).toEqual([]);
    expect(run.state.writes).toHaveLength(1);
    expect(run.state.dod.find((i) => i.id === 'verify')?.status).toBe('unverified');

    run.approveWrite(run.state.writes[0].id);
    expect(d.workspace.read('hello.txt')).toBe('hello from ei\n');
    expect(run.state.phase).toBe('done');
    expect(isGreen(run.state.dod)).toBe(true);
    expect(run.state.statusLine).toMatch(/^done/);
  });

  it('leaves the workspace untouched on reject and never goes green', async () => {
    const d = deps();
    const run = AgentRun.create('make a rejected write', 'build', d);
    await run.start();
    run.approvePlan();
    run.rejectWrite(run.state.writes[0].id);
    expect(d.workspace.list()).toEqual([]);
    expect(run.state.phase).toBe('rejected');
    expect(run.state.planStatus).toBe('approved');
    expect(isGreen(run.state.dod)).toBe(false);
    expect(run.state.statusLine).toMatch(/rejected/);
  });

  it('ask mode answers without a plan or any write', async () => {
    const d = deps();
    const run = AgentRun.create('what is a hunk?', 'ask', d);
    await run.start();
    expect(run.state.phase).toBe('done');
    expect(run.state.plan).toBeUndefined();
    expect(run.state.writes).toHaveLength(0);
    expect(d.workspace.list()).toEqual([]);
    expect(isGreen(run.state.dod)).toBe(false);
    expect(run.state.statusLine).toMatch(/answered/);
  });

  it('ask mode never waits on a plan card, even when the provider proposes one', async () => {
    // Wave 0.4: ask cannot write, so a plan approval tap is meaningless.
    // A real provider may still reply plan-shaped; the run must answer
    // immediately, propose no writes, and drop the plan checklist item.
    const stubPlanProvider = {
      id: 'stub-plan',
      label: 'stub returning a plan',
      validateKey: async () => ({ ok: true, detail: 'stub' }),
      listModels: async () => [],
      capabilities: async () => ({ text: true, image: false, stt: false }),
      respond: async () => ({
        message: 'Here is the answer.',
        plan: {
          title: 'Plan-shaped reply to an ask',
          rationale: 'Real providers may format answers this way.',
          steps: [{ id: 's1', text: 'Answer the question' }],
        },
        writes: [{ path: 'hello.txt', content: 'hello from ei\n' }],
      }),
    };
    const d = deps({ provider: stubPlanProvider });
    const run = AgentRun.create('what is a hunk?', 'ask', d);
    await run.start();
    expect(run.state.phase).toBe('done');
    expect(run.state.writes).toHaveLength(0);
    expect(d.workspace.list()).toEqual([]);
    expect(run.state.dod.map((i) => i.id)).not.toContain('plan');
    expect(isGreen(run.state.dod)).toBe(false);
    expect(run.state.statusLine).toMatch(/answered/);
    expect(() => run.approvePlan()).toThrow(/no plan is awaiting/);
  });

  it('blocks a plan that proposes a path escape, writing nothing', async () => {
    const d = deps();
    const run = AgentRun.create('escape the root', 'build', d);
    await run.start();
    run.approvePlan();
    expect(run.state.phase).toBe('blocked');
    expect(run.state.statusLine).toMatch(/SECURITY_VIOLATION/);
    expect(d.workspace.list()).toEqual([]);
    expect(isGreen(run.state.dod)).toBe(false);
  });

  it('legacy runtime skips the plan card but keeps the gate', async () => {
    const d = deps({ runtime: 'legacy' });
    const run = AgentRun.create('make a greeting', 'build', d);
    await run.start();
    expect(run.state.phase).toBe('awaiting_write');
    expect(run.state.dod.map((i) => i.id)).not.toContain('plan');
    run.approveWrite(run.state.writes[0].id);
    expect(isGreen(run.state.dod)).toBe(true);
  });
});

describe('runtime kill switch', () => {
  it('follows the flag', () => {
    expect(selectRuntime(DEFAULT_FLAGS)).toBe('graph');
    expect(selectRuntime({ ...DEFAULT_FLAGS, runtime: { graph: false } })).toBe('legacy');
  });
});

describe('traces', () => {
  it('writes nothing without consent', () => {
    const sink = new MemoryTraceSink();
    const t = new TraceRecorder('unset', sink);
    expect(t.record('provider.request', 'agent', { task: 'x' })).toBeNull();
    expect(t.all()).toHaveLength(0);
  });

  it('redacts secrets and never marks closed output trainable', () => {
    const sink = new MemoryTraceSink();
    const t = new TraceRecorder('granted', sink);
    const rec = t.record('provider.request', 'agent', {
      apiKey: 'sk-live-abcdefghijklmnop',
      note: 'mail me at a@b.com with Bearer abcdefghijklmnop',
    });
    expect(rec).not.toBeNull();
    expect(JSON.stringify(rec)).not.toContain('sk-live-abcdefghijklmnop');
    expect(JSON.stringify(rec)).not.toContain('a@b.com');
    expect(rec!.trainable).toBe(false);
    expect(rec!.redacted).toContain('apiKey');
  });
});

describe('session', () => {
  it('round-trips the run state', async () => {
    const mem = new Map<string, string>();
    const storage: SessionStorage = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
      removeItem: (k) => void mem.delete(k),
    };
    const d = deps();
    const run = AgentRun.create('make a greeting', 'build', { ...d, persist: (s) => saveSession(s, storage) });
    await run.start();
    const restored = loadSession(storage);
    // G1 item 3: task text never persists (was 'make a greeting' pre-fix).
    expect(restored?.task).toBe('');
    expect(mem.get('ei-session-v1')).not.toContain('make a greeting');
    expect(restored?.phase).toBe('awaiting_plan');
  });
});

describe('effort tiers', () => {
  it('picks T0 for a short ask and T3 for an open investigation', () => {
    expect(selectEffort('what is a hunk?', 'ask').tier).toBe('T0');
    expect(selectEffort('investigate why the build fails across modules', 'build').tier).toBe('T3');
    expect(selectEffort('fix the failing test', 'debug').tier).toBe('T2');
    expect(selectEffort('add a button', 'build').tier).toBe('T1');
  });

  it('exposes monotonic step budgets', () => {
    const t = ['T0', 'T1', 'T2', 'T3'] as const;
    for (let i = 1; i < t.length; i++) {
      expect(EFFORT_PROFILES[t[i]].maxSteps).toBeGreaterThan(EFFORT_PROFILES[t[i - 1]].maxSteps);
    }
  });
});

describe('provider layer', () => {
  it('builds each provider request in its own documented shape', () => {
    const base = { model: 'm', system: 's', user: 'u', maxTokens: 10 };
    expect(buildOpenAiRequest(base)).toMatchObject({ max_tokens: 10, messages: [{ role: 'system' }, { role: 'user' }] });
    expect(buildAnthropicRequest(base)).toMatchObject({ system: 's', max_tokens: 10 });
    expect(buildAnthropicRequest(base)).not.toHaveProperty('messages.0.content.system');
    expect(buildGeminiRequest(base)).toHaveProperty('systemInstruction.parts.0.text', 's');
    expect(authHeaders('anthropic', 'k')).toHaveProperty('anthropic-version');
    expect(authHeaders('openai', 'k')).toHaveProperty('authorization', 'Bearer k');
    expect(authHeaders('gemini', 'k')).toHaveProperty('x-goog-api-key', 'k');
  });

  it('mock provider reports no speech support, so no mic is offered', async () => {
    const caps = await new MockProvider().capabilities('key');
    expect(caps.stt).toBe(false);
    expect(caps.text).toBe(true);
  });
});
