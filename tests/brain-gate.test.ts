import { describe, expect, it } from 'vitest';
import { checkClaim, checkEvidence, mayPromote, parseEvidenceRef } from '../src/brain/gate';

describe('evidence gate: ref parsing', () => {
  it('accepts the five typed refs', () => {
    expect(parseEvidenceRef('file:src/main.ts#L10-L20')).toMatchObject({ kind: 'file', lineStart: 10, lineEnd: 20 });
    expect(parseEvidenceRef('commit:29ace51')).toMatchObject({ kind: 'commit' });
    expect(parseEvidenceRef('test:provider-logs')).toMatchObject({ kind: 'test' });
    expect(parseEvidenceRef('device:E1B-018')).toMatchObject({ kind: 'device' });
    expect(parseEvidenceRef('utterance:u-12')).toMatchObject({ kind: 'utterance' });
  });

  it('rejects malformed, escaping and reversed ranges', () => {
    expect(parseEvidenceRef('file:../../etc/passwd')).toBeNull();
    expect(parseEvidenceRef('file:/etc/passwd')).toBeNull();
    expect(parseEvidenceRef('file:src/a.ts#L20-L10')).toBeNull();
    expect(parseEvidenceRef('commit:not-a-sha')).toBeNull();
    expect(parseEvidenceRef('test:')).toBeNull();
    expect(parseEvidenceRef('just some text')).toBeNull();
  });
});

describe('evidence gate: confidence rules', () => {
  it('lets low confidence stand alone', () => {
    expect(checkEvidence([], 'low').ok).toBe(true);
  });

  it('refuses medium and high without a resolvable ref', () => {
    expect(checkEvidence([], 'medium').ok).toBe(false);
    expect(checkEvidence(['nonsense'], 'high').ok).toBe(false);
  });

  it('accepts medium with one good ref and reports the bad ones', () => {
    const result = checkEvidence(['test:brain-gate', 'nonsense'], 'medium');
    expect(result.ok).toBe(false);
    expect(result.rejected).toEqual(['nonsense']);
    expect(result.valid).toHaveLength(1);
  });
});

describe('evidence gate: claims', () => {
  const records = [
    { id: 'dec-0001', status: 'active' as const },
    { id: 'dec-0002', status: 'superseded' as const },
  ];

  it('flags an assertion with no citation as unverified', () => {
    const result = checkClaim({ text: 'The tests pass.', citations: [], records });
    expect(result.ok).toBe(false);
    expect(result.unverifiedSentences).toEqual(['The tests pass.']);
  });

  it('accepts an assertion that cites an active record', () => {
    const result = checkClaim({ text: 'The tests pass (dec-0001).', citations: ['dec-0001'], records });
    expect(result.ok).toBe(true);
  });

  it('never presents a superseded record as current (G4)', () => {
    const result = checkClaim({ text: 'The tests pass (dec-0002).', citations: ['dec-0002'], records });
    expect(result.ok).toBe(false);
    expect(result.deadCitations).toEqual(['dec-0002']);
  });

  it('accepts a claim backed by a tool result id', () => {
    const result = checkClaim({
      text: 'The build is done.',
      citations: [],
      records,
      evidenceIds: ['test:brain-gate'],
    });
    expect(result.ok).toBe(true);
  });
});

describe('evidence gate: promotion', () => {
  it('needs provenance as well as evidence', () => {
    const result = mayPromote({ confidence: 'high', evidenceRefs: ['test:x'], hasTraceOrUtterance: false });
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toMatch(/trace/);
  });

  it('passes with both', () => {
    expect(mayPromote({ confidence: 'high', evidenceRefs: ['test:x'], hasTraceOrUtterance: true }).ok).toBe(true);
  });
});
