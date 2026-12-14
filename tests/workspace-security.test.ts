import { describe, expect, it } from 'vitest';
import { assertWorkspaceRelative } from '../src/workspace/native';

/**
 * Traversal red-team corpus. Every vector must be blocked before it reaches the
 * native bridge. The native plugin performs the same check again on segments.
 */
const VECTORS = [
  '../etc/passwd',
  '..',
  'a/../../b',
  'a/..',
  '/etc/passwd',
  '//server/share',
  '\\windows\\system32',
  'a\\..\\b',
  'a\0b',
  '',
  './../x',
  'x/./../../y',
  '../../..',
  '%2e%2e%2fetc',
  '..%2f..%2fetc',
  'a/b/../../../c',
  'a/./../../..',
  'a//..//b',
  '..%5c..%5cwindows',
  '\\\\?\\C:\\',
];

describe('workspace traversal red-team', () => {
  it.each(VECTORS)('blocks %j', (v) => {
    expect(() => assertWorkspaceRelative(v)).toThrow(/SECURITY_VIOLATION/);
  });

  it('blocks all 20 vectors with no exceptions', () => {
    let blocked = 0;
    for (const v of VECTORS) {
      try {
        assertWorkspaceRelative(v);
      } catch {
        blocked++;
      }
    }
    expect(blocked).toBe(VECTORS.length);
    expect(VECTORS.length).toBeGreaterThanOrEqual(20);
  });

  it('permits ordinary nested paths', () => {
    expect(assertWorkspaceRelative('notes/today.md')).toBe('notes/today.md');
    expect(assertWorkspaceRelative('ei-home/brain/decisions.json')).toBe('ei-home/brain/decisions.json');
  });
});
