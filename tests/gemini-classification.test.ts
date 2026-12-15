import { describe, it, expect } from 'vitest';
import { classifyResponse } from '../src/agent/providers/registry';

describe('gemini 400 classification (C3)', () => {
  it('real fixture 400 with invalid-key marker -> bad-key', () => {
    const f = require('./fixtures/real-providers/gemini.json');
    const r = classifyResponse({ kind: 'gemini', httpStatus: f.status, parsed: f.body, rawText: '' });
    expect(r.state).toBe('bad-key');
  });
  it('bare 400 without marker -> refused', () => {
    const r = classifyResponse({ kind: 'gemini', httpStatus: 400, parsed: { error: { code: 400, message: 'some other error' } }, rawText: '' });
    expect(r.state).toBe('refused');
  });
});
