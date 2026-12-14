import { describe, expect, it } from 'vitest';
import {
  assertTransferScope,
  baseName,
  joinRel,
  parentDir,
  percentOf,
  resolveConflict,
  summarizeTransfer,
} from '../src/workspace/transfer';

describe('transfer path rules', () => {
  it('joins a folder and a name', () => {
    expect(joinRel('', 'a.txt')).toBe('a.txt');
    expect(joinRel('docs', 'a.txt')).toBe('docs/a.txt');
    expect(joinRel('docs/deep', 'a.txt')).toBe('docs/deep/a.txt');
  });

  it.each(['../x', 'a/b', '..', '.', '', 'a\\b'])('refuses the bad name %j', (name) => {
    expect(() => joinRel('docs', name)).toThrow();
  });

  it('refuses a destination outside the root', () => {
    expect(() => assertTransferScope('a.txt', '../a.txt')).toThrow(/SECURITY_VIOLATION/);
    expect(() => assertTransferScope('a.txt', '/tmp/a.txt')).toThrow(/SECURITY_VIOLATION/);
  });

  it('refuses copying a folder into itself or its own subtree', () => {
    expect(() => assertTransferScope('docs', 'docs', true)).toThrow(/same path/);
    expect(() => assertTransferScope('docs', 'docs/deep', true)).toThrow(/into itself/);
    expect(() => assertTransferScope('docs', 'docs2/x', true)).not.toThrow();
  });

  it('allows a file copy next to itself under a new name', () => {
    expect(() => assertTransferScope('docs/a.txt', 'docs/b.txt')).not.toThrow();
  });

  it('derives names and parents', () => {
    expect(baseName('a/b/c.txt')).toBe('c.txt');
    expect(baseName('c.txt')).toBe('c.txt');
    expect(parentDir('a/b/c.txt')).toBe('a/b');
    expect(parentDir('c.txt')).toBe('');
  });
});

describe('conflict handling', () => {
  it('proceeds when the destination is free, without overwriting', () => {
    expect(resolveConflict(false, 'ask')).toEqual({ proceed: true, overwrite: false, reason: '' });
  });

  it('stops and asks when the name is taken', () => {
    const d = resolveConflict(true, 'ask');
    expect(d.proceed).toBe(false);
    expect(d.overwrite).toBe(false);
    expect(d.reason).toMatch(/already exists/);
  });

  it('overwrites only when explicitly chosen', () => {
    expect(resolveConflict(true, 'overwrite')).toEqual({ proceed: true, overwrite: true, reason: '' });
  });

  it('cancels without touching the existing file', () => {
    const d = resolveConflict(true, 'cancel');
    expect(d.proceed).toBe(false);
    expect(d.reason).toBe('cancelled');
  });
});

describe('progress and summary', () => {
  it('never divides by zero', () => {
    expect(percentOf(10, 0)).toBe(0);
    expect(percentOf(10, Number.NaN)).toBe(0);
  });

  it('clamps progress', () => {
    expect(percentOf(50, 100)).toBe(50);
    expect(percentOf(150, 100)).toBe(100);
    expect(percentOf(-5, 100)).toBe(0);
  });

  it('summarises a copy', () => {
    const s = summarizeTransfer({ mode: 'copy', bytes: 2048, durationMs: 1500, to: 'docs/a.txt' });
    expect(s).toBe('copied 2.0 KB to docs/a.txt in 1.5s');
  });

  it('summarises a move', () => {
    const s = summarizeTransfer({ mode: 'move', bytes: 10 * 1024 * 1024, durationMs: 30000, to: 'x/y' });
    expect(s).toBe('moved 10.0 MB to x/y in 30s');
  });

  it('says plainly when a cancel left nothing behind', () => {
    const s = summarizeTransfer({ mode: 'copy', bytes: 4096, durationMs: 900, to: 'x', cancelled: true });
    expect(s).toMatch(/cancelled after 4.0 KB — nothing was left behind/);
  });
});
