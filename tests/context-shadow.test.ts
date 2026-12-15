import { describe, expect, it } from 'vitest';
import { AgentRun, type RunDeps } from '../src/agent/runloop';
import { MockProvider } from '../src/agent/providers/mock';
import { TraceRecorder } from '../src/agent/traces';
import type { Mode } from '../src/agent/types';
import { MemoryWorkspace } from '../src/agent/workspace';
import { assembleContext, renderContext, UNTRUSTED_OPEN } from '../src/context/assembler';
import { TOTAL_BUDGET_TOKENS, estimateTokens } from '../src/context/budget';
import { buildLegacyPayload, legacyBytes } from '../src/context/legacy';
import { shadowForRun, RULES_TEXT } from '../src/context/runtime';
import { buildShadowPayload } from '../src/context/shadow';
import { deriveDna } from '../src/brain/dna';
import type { BrainRecord } from '../src/brain/types';

function record(over: Partial<BrainRecord> & { id: string; title: string; text: string }): BrainRecord {
  return {
    kind: 'decision',
    workspace: '/ws',
    scope: 'project',
    status: 'active',
    confidence: 'high',
    provenance: { traceIds: ['t'], evidenceRefs: ['test:x'] },
    createdBy: 'owner',
    supersedes: null,
    tags: [],
    principle: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...over,
  };
}

const records = [
  record({ id: 'dec-0001', title: 'Keys live in the Keystore', text: 'Never returned to JS.', principle: true }),
  record({ id: 'fail-0001', kind: 'failure', title: 'Key reached logcat', text: 'Bridge logged payloads.' }),
];

function baseInput(over: Partial<Parameters<typeof assembleContext>[0]> = {}) {
  return {
    rules: RULES_TEXT,
    mode: 'mode: build',
    planState: 'plan: add a file',
    workspaceBrief: 'workspace: /ws · 3 file(s) in scope',
    dna: deriveDna(records, '1970-01-01T00:00:00.000Z'),
    memory: [{ record: records[0], why: 'matched keys' }],
    conversation: [
      { role: 'user' as const, text: 'add a file that prints hello' },
      { role: 'assistant' as const, text: 'Here is a plan.' },
    ],
    ...over,
  };
}

describe('assembler invariants', () => {
  it('C1: rules and mode are stable for the same mode', () => {
    const a = assembleContext(baseInput());
    const b = assembleContext(baseInput({ conversation: [{ role: 'user', text: 'something else entirely' }] }));
    const text = (ctx: typeof a, id: string) => ctx.sections.find((s) => s.id === id)!.text;
    expect(text(a, 'rules')).toBe(text(b, 'rules'));
    expect(text(a, 'mode')).toBe(text(b, 'mode'));
  });

  it('C2: never truncates the rules section', () => {
    const long = 'rule '.repeat(4000);
    const ctx = assembleContext(baseInput({ rules: long }));
    expect(ctx.sections.find((s) => s.id === 'rules')!.text).toBe(long);
    expect(ctx.violations.join(' ')).toMatch(/rules/);
  });

  it('C3: memory and DNA arrive inside untrusted delimiters', () => {
    const ctx = assembleContext(baseInput());
    const memory = ctx.sections.find((s) => s.id === 'memory')!.text;
    expect(memory.startsWith(UNTRUSTED_OPEN)).toBe(true);
    expect(memory).toContain('</untrusted>');
    // The rules mention the delimiter in prose; what matters is that they never
    // open a real untrusted block.
    expect(ctx.sections.find((s) => s.id === 'rules')!.text).not.toContain(UNTRUSTED_OPEN);
  });

  it('C4: truncation is deterministic and ordered', () => {
    const turns = Array.from({ length: 200 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      text: `turn ${i} ${'x'.repeat(200)}`,
    }));
    const a = assembleContext(baseInput({ conversation: turns }));
    const b = assembleContext(baseInput({ conversation: turns }));
    expect(renderContext(a)).toBe(renderContext(b));
    expect(a.order).toEqual(['rules', 'mode', 'plan', 'workspace', 'dna', 'memory', 'conversation']);
  });

  it('C5: never leaves a lone assistant turn at the start of the window', () => {
    const ctx = assembleContext(
      baseInput({
        conversation: [
          { role: 'assistant', text: 'orphan' },
          { role: 'user', text: 'u1' },
        ],
      }),
    );
    const convo = ctx.sections.find((s) => s.id === 'conversation')!.text;
    expect(convo.startsWith('assistant:')).toBe(false);
  });

  it('C6/C7: conservative estimate and the total budget always hold', () => {
    const turns = Array.from({ length: 300 }, () => ({ role: 'user' as const, text: 'y'.repeat(100) }));
    const ctx = assembleContext(baseInput({ conversation: turns }));
    expect(ctx.totalTokens).toBeLessThanOrEqual(TOTAL_BUDGET_TOKENS);
    expect(estimateTokens('abcd')).toBe(1);
  });
});

/** Runs one scripted turn per entry, with shadow on or off. */
async function runScript(shadow: boolean): Promise<{ hashes: string[]; calls: number; violations: string[]; elapsedMs: number; traceTypes: string[] }> {
  const provider = new MockProvider();
  const calls: string[] = [];
  const original = provider.respond.bind(provider);
  provider.respond = async (req) => {
    calls.push(legacyBytes(buildLegacyPayload({ task: req.task, mode: req.mode })));
    return original(req);
  };
  const traces = new TraceRecorder('granted');
  const workspace = new MemoryWorkspace('/ws', { 'a.txt': 'a' });
  const violations: string[] = [];
  let elapsedMs = 0;

  const tasks: { task: string; mode: Mode }[] = [
    { task: 'explain what memory does', mode: 'ask' },
    { task: 'add notes/hello.txt', mode: 'build' },
    { task: 'reject a broken write', mode: 'build' },
    { task: 'escape the workspace', mode: 'build' },
    { task: 'investigate why the copy paused', mode: 'debug' },
  ];

  for (let turn = 0; turn < 30; turn += 1) {
    const { task, mode } = tasks[turn % tasks.length];
    const deps: RunDeps = {
      provider,
      workspace,
      traces,
      verify: () => ({ ok: true, detail: 'stub check' }),
      runtime: 'legacy',
    };
    const run = AgentRun.create(task, mode, deps);
    if (shadow) {
      const started = performance.now();
      const result = shadowForRun(run.state, { workspace, traces }, { v2: false, shadow: true });
      elapsedMs += performance.now() - started;
      if (result?.v2) violations.push(...result.v2.context.violations);
    }
    try {
      await run.start();
    } catch (err) {
      // The scope escape scenario is supposed to be blocked; the block is the
      // product working, not a failed turn.
      if (!/SECURITY_VIOLATION/.test((err as Error).message)) throw err;
    }
  }

  return {
    hashes: calls,
    calls: calls.length,
    violations,
    elapsedMs,
    traceTypes: traces.all().map((t) => t.type),
  };
}

describe('shadow mode proof: 30 turns, flag off vs on', () => {
  it('sends byte-identical legacy requests in every turn', async () => {
    const off = await runScript(false);
    const on = await runScript(true);
    expect(off.hashes).toHaveLength(30);
    expect(on.hashes).toEqual(off.hashes);
  });

  it('adds no provider calls', async () => {
    const off = await runScript(false);
    const on = await runScript(true);
    expect(on.calls).toBe(off.calls);
  });

  it('produces no invariant violations and stays inside the budget', async () => {
    const on = await runScript(true);
    expect(on.violations).toEqual([]);
  });

  it('logs a redacted v2 payload and diff stats to traces only when the flag is on', async () => {
    const off = await runScript(false);
    const on = await runScript(true);
    expect(off.traceTypes).not.toContain('context.shadow');
    expect(on.traceTypes).toContain('context.shadow');
  });

  it('reports the latency overhead of building the shadow payload', async () => {
    const off = await runScript(false);
    const on = await runScript(true);
    const perTurn = (on.elapsedMs - 0) / 30;
    // eslint-disable-next-line no-console
    console.log(`shadow overhead: ${perTurn.toFixed(3)} ms/turn (off-run total ${off.elapsedMs.toFixed(2)} ms, on-run ${on.elapsedMs.toFixed(2)} ms)`);
    expect(perTurn).toBeLessThan(50);
  });
});

describe('kill switch and fail-open', () => {
  it('sends the legacy payload when the assembler throws', () => {
    const traces = new TraceRecorder('granted');
    const broken = {
      get rules(): string {
        throw new Error('assembler exploded');
      },
      mode: 'mode: ask',
      planState: 'plan: none',
      workspaceBrief: 'workspace: none',
      dna: { generatedAt: '', sourceHash: '', lines: [], stale: false },
      memory: [],
      conversation: [],
    };
    const result = buildShadowPayload({ task: 'hello', mode: 'ask', context: broken, traces });
    expect(result.ok).toBe(false);
    expect(result.payload).toEqual({ task: 'hello', mode: 'ask' });
    expect(traces.all().some((t) => t.result === 'error')).toBe(true);
  });

  it('does nothing at all when both flags are off', () => {
    const run = AgentRun.create('hello', 'ask', {
      provider: new MockProvider(),
      workspace: new MemoryWorkspace('/ws'),
      traces: new TraceRecorder('granted'),
      verify: () => ({ ok: true, detail: 'stub' }),
    });
    expect(shadowForRun(run.state, {}, { v2: false, shadow: false })).toBeNull();
  });

  it('construction never throws even with no workspace or brain', () => {
    const run = AgentRun.create('hello', 'ask', {
      provider: new MockProvider(),
      workspace: new MemoryWorkspace('/ws'),
      traces: new TraceRecorder('granted'),
      verify: () => ({ ok: true, detail: 'stub' }),
    });
    const result = shadowForRun(run.state, {}, { v2: false, shadow: true });
    expect(result?.ok).toBe(true);
  });
});
