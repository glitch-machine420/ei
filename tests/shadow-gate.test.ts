import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * G1 item 4: shadowForRun (assembler path) must execute zero times when the
 * shadow flag is off, and exactly as before when it is on.
 */

const spy = vi.hoisted(() => ({ calls: 0 }));

vi.mock('../src/context/runtime', () => ({
  shadowForRun: () => {
    spy.calls += 1;
  },
}));

import { AgentRun } from '../src/agent/runloop';
import { MockProvider } from '../src/agent/providers/mock';
import { MemoryWorkspace } from '../src/agent/workspace';
import { TraceRecorder } from '../src/agent/traces';
import { saveContextFlags } from '../src/context/flags';

function stubLocalStorage() {
  const map = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
  return map;
}

async function runOnce() {
  const run = AgentRun.create('say hi', 'ask', {
    provider: new MockProvider(),
    workspace: new MemoryWorkspace('/workspace'),
    traces: new TraceRecorder('denied'),
    verify: () => ({ ok: true, detail: 'n/a' }),
  });
  await run.start();
}

describe('shadow gate (G1 item 4)', () => {
  beforeEach(() => {
    spy.calls = 0;
    stubLocalStorage();
  });

  it('flag off: zero assembler/shadow executions', async () => {
    await runOnce();
    expect(spy.calls).toBe(0);
  });

  it('flag on: shadow path runs exactly once, unchanged', async () => {
    saveContextFlags({ v2: false, shadow: true });
    await runOnce();
    expect(spy.calls).toBe(1);
  });
});
