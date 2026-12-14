import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importSnapshot } from '../src/brain/snapshot';

/**
 * Verifies a snapshot pulled off the device. The device proof writes the file
 * through the scoped workspace layer; this test runs the same importer against
 * the pulled copy, so "the file imports cleanly on the phone" is not taken on
 * the phone's word alone.
 *
 * Skips unless EI_SNAPSHOT points at a file.
 */
const path = process.env.EI_SNAPSHOT;

describe.skipIf(!path || !existsSync(path))('device snapshot file', () => {
  it('verifies its hash chain line by line', () => {
    const result = importSnapshot(readFileSync(path!, 'utf8'));
    expect(result.ok).toBe(true);
    expect(result.quarantined).toEqual([]);
    expect(result.events.length).toBeGreaterThan(0);
    expect(result.events.some((e) => e.type === 'propose')).toBe(true);
  });

  it('contains no key-shaped text', () => {
    const text = readFileSync(path!, 'utf8');
    expect(text).not.toMatch(/sk-[A-Za-z0-9-]{16,}/);
    expect(text).not.toContain('sk-ei-CANARY-0000');
  });
});
