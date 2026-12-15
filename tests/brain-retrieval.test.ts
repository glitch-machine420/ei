import { describe, expect, it } from 'vitest';
import { estimateTokens, search, tokenize } from '../src/brain/retrieve';
import type { BrainRecord } from '../src/brain/types';

function record(over: Partial<BrainRecord> & { id: string; title: string; text: string }): BrainRecord {
  return {
    kind: 'decision',
    workspace: 'global',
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

const corpus = [
  record({ id: 'dec-0001', title: 'Keys live in the Keystore', text: 'Provider keys are encrypted and never returned to JS.', tags: ['keys', 'security'] }),
  record({ id: 'fail-0001', kind: 'failure', title: 'Key leaked into logcat', text: 'The bridge printed the saveKey payload.', tags: ['logging', 'keys'] }),
  record({ id: 'dec-0002', title: 'Copy is atomic', text: 'A temp document is renamed after the flush.', tags: ['files', 'copy'] }),
  record({ id: 'dec-0003', title: 'Old copy rule', text: 'Copy wrote straight to the destination.', status: 'superseded' }),
];

describe('retrieval', () => {
  it('tokenizes without stop words', () => {
    expect(tokenize('The key is in the store')).toEqual(['key', 'store']);
  });

  it('finds the record that answers the question', () => {
    const hits = search(corpus, 'where do provider keys live?');
    expect(hits[0].record.id).toBe('dec-0001');
    expect(hits[0].why).toMatch(/matched/);
  });

  it('never returns a superseded record unless history is asked for', () => {
    expect(search(corpus, 'copy rule').map((h) => h.record.id)).not.toContain('dec-0003');
    expect(search(corpus, 'copy rule', { includeHistory: true }).map((h) => h.record.id)).toContain('dec-0003');
  });

  it('applies structured filters', () => {
    expect(search(corpus, 'keys', { kinds: ['failure'] }).map((h) => h.record.id)).toEqual(['fail-0001']);
    expect(search(corpus, 'keys', { confidence: ['low'] })).toHaveLength(0);
  });

  it('returns an empty list for an empty or unmatched query', () => {
    expect(search(corpus, '')).toEqual([]);
    expect(search(corpus, 'quantum chromodynamics')).toEqual([]);
  });

  it('fails open on a broken record instead of throwing', () => {
    const broken = [{ ...corpus[0], title: undefined as unknown as string }];
    expect(() => search(broken, 'keys')).not.toThrow();
  });

  it('estimates tokens conservatively', () => {
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('a'.repeat(400))).toBe(100);
  });
});
