import { describe, expect, it } from 'vitest';
import { evaluateDod, gateFinalMessage, isGreen } from '../src/agent/dod';

const events = [
  { id: 'e1', type: 'plan-approved' as const, at: '2026-01-01T00:00:00Z' },
  { id: 'e2', type: 'diff-approved' as const, at: '2026-01-01T00:00:01Z' },
];

describe('evidence gate wired into the Definition of Done', () => {
  it('flags a success claim with no tool result', () => {
    const items = evaluateDod(events, { ok: true, detail: 'npm test: 155 passed' });
    expect(isGreen(items)).toBe(true);
    const gate = gateFinalMessage(items, 'Tests pass and the bug is fixed.', []);
    expect(gate.ok).toBe(false);
    expect(gate.unverifiedSentences.length).toBeGreaterThan(0);
    expect(gate.headline).toMatch(/claims more than/);
  });

  it('accepts the same claim when the turn produced a machine result', () => {
    const items = evaluateDod(events, { ok: true, detail: 'npm test: 155 passed' });
    const gate = gateFinalMessage(items, 'Tests pass and the bug is fixed.', ['test:brain-dod']);
    expect(gate.ok).toBe(true);
    expect(gate.headline).toMatch(/done/);
  });

  it('does not flag a message that asserts nothing', () => {
    const items = evaluateDod(events, null);
    const gate = gateFinalMessage(items, 'Here is the plan you asked for.', []);
    expect(gate.ok).toBe(true);
  });
});
