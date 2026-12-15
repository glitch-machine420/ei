import { describe, expect, it } from 'vitest';
import { deriveDna, forgetFromDna, isDnaStale } from '../src/brain/dna';
import { buildGraph, neighbours, removeNode } from './fixtures/brain/graph';
import type { BrainRecord } from '../src/brain/types';

function rec(over: Partial<BrainRecord> & { id: string; title: string; text: string }): BrainRecord {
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
  rec({ id: 'dec-0001', title: 'Android first', text: 'Capacitor and TypeScript.', principle: true, tags: ['architecture'] }),
  rec({ id: 'dec-0002', title: 'Keys in Keystore', text: 'Never returned to JS.', principle: true, tags: ['security'] }),
  rec({ id: 'con-0001', kind: 'constraint', title: 'No paid calls', text: 'Zero paid model calls.' }),
  rec({ id: 'fail-0001', kind: 'failure', title: 'Key leak', text: 'Bridge printed payloads.', source: 'dec-0002' }),
  rec({ id: 'dec-0003', title: 'Superseded rule', text: 'old', status: 'superseded', supersedes: 'dec-0001' }),
];

describe('world graph', () => {
  it('derives nodes and edges from records', () => {
    const graph = buildGraph(records, { files: ['src/main.ts'], tools: ['copy'], providers: ['openai'] });
    const ids = graph.nodes.map((n) => n.id);
    expect(ids).toContain('dec-0001');
    expect(ids).toContain('file:src/main.ts');
    expect(ids).toContain('tool:copy');
    expect(ids).toContain('provider:openai');
    expect(graph.edges.some((e) => e.from === 'fail-0001' && e.relation === 'caused-by')).toBe(true);
    expect(graph.edges.some((e) => e.relation === 'supersedes')).toBe(true);
  });

  it('is deterministic', () => {
    expect(buildGraph(records)).toEqual(buildGraph(records));
  });

  it('answers neighbour queries without looping on a cycle', () => {
    const graph = buildGraph(records);
    const out = neighbours(graph, 'dec-0002', { depth: 3 });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((n) => n.node !== undefined)).toBe(true);
  });

  it('drops a forgotten record and its edges', () => {
    const graph = removeNode(buildGraph(records), 'fail-0001');
    expect(graph.nodes.some((n) => n.id === 'fail-0001')).toBe(false);
    expect(graph.edges.some((e) => e.from === 'fail-0001' || e.to === 'fail-0001')).toBe(false);
  });
});

describe('project DNA', () => {
  it('derives lines from principles and constraints, each with sources', () => {
    const dna = deriveDna(records, '2026-01-02T00:00:00Z');
    expect(dna.lines.length).toBe(3);
    expect(dna.lines.every((l) => l.sourceIds.length > 0)).toBe(true);
    expect(dna.lines.some((l) => l.section === 'Constraints')).toBe(true);
  });

  it('is deterministic for the same input', () => {
    expect(deriveDna(records, '2026-01-02T00:00:00Z')).toEqual(deriveDna(records, '2026-01-02T00:00:00Z'));
  });

  it('flags staleness when a source record changes', () => {
    const dna = deriveDna(records, '2026-01-02T00:00:00Z');
    expect(isDnaStale(dna, records)).toBe(false);
    const changed = records.map((r) => (r.id === 'dec-0001' ? { ...r, title: 'Android only' } : r));
    expect(isDnaStale(dna, changed)).toBe(true);
  });

  it('drops a line whose only source was forgotten', () => {
    const dna = deriveDna(records, '2026-01-02T00:00:00Z');
    const after = forgetFromDna(dna, 'con-0001');
    expect(after.lines.some((l) => l.sourceIds.includes('con-0001'))).toBe(false);
    expect(after.stale).toBe(true);
  });
});
