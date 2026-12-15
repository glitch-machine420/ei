import { describe, expect, it } from 'vitest';
import {
  assessRootBreadth,
  BROAD_ROOT_ENTRY_THRESHOLD,
  broadRootNotice,
} from '../src/workspace/rootguard';

/**
 * Root breadth. The real risk: the SAF picker hands back "Documents" and ei then
 * owns a shared folder. We warn and ask, we never block, and the heuristics are
 * tested against fake roots so the rule cannot drift unnoticed.
 */
describe('root breadth assessment', () => {
  it('accepts a dedicated folder with few entries', () => {
    const b = assessRootBreadth({ name: 'ei', kind: 'internal', entryCount: 3 });
    expect(b.broad).toBe(false);
    expect(b.reasons).toEqual([]);
    expect(b.entryCount).toBe(3);
  });

  it('accepts an unlisted project folder even when it has content', () => {
    const b = assessRootBreadth({ name: 'thesis-notes', kind: 'internal', entryCount: 40 });
    expect(b.broad).toBe(false);
  });

  it.each(['Documents', 'Download', 'Downloads', 'DCIM', 'Pictures', 'Movies', 'Music', 'Internal storage', 'SD card'])(
    'flags the top-level container %j',
    (name) => {
      const b = assessRootBreadth({ name, kind: 'internal', entryCount: 2 });
      expect(b.broad).toBe(true);
      expect(b.reasons.join(' ')).toMatch(/top-level folder/);
    },
  );

  it('flags a volume root', () => {
    const b = assessRootBreadth({ name: 'storage', kind: 'external', volumeRoot: true, entryCount: 1 });
    expect(b.broad).toBe(true);
    expect(b.reasons.join(' ')).toMatch(/whole storage volume/);
  });

  it('flags a folder that already holds many entries', () => {
    const b = assessRootBreadth({
      name: 'work',
      kind: 'internal',
      entryCount: BROAD_ROOT_ENTRY_THRESHOLD,
    });
    expect(b.broad).toBe(true);
    expect(b.reasons.join(' ')).toMatch(/already holds 60 entries/);
  });

  it('does not flag one entry below the threshold', () => {
    const b = assessRootBreadth({
      name: 'work',
      kind: 'internal',
      entryCount: BROAD_ROOT_ENTRY_THRESHOLD - 1,
    });
    expect(b.broad).toBe(false);
  });

  it('flags a nameless folder', () => {
    const b = assessRootBreadth({ name: '   ', kind: 'internal', entryCount: 0 });
    expect(b.broad).toBe(true);
    expect(b.reasons.join(' ')).toMatch(/did not give this folder a name/);
  });

  it('is honest when the entry count failed but the name is top-level', () => {
    const b = assessRootBreadth({ name: 'DCIM', kind: 'internal', entryCount: -1 });
    expect(b.broad).toBe(true);
    expect(b.reasons.join(' ')).toMatch(/could not be counted/);
    expect(b.entryCount).toBeNull();
  });

  it('treats an unknown count on an ordinary folder as not broad', () => {
    const b = assessRootBreadth({ name: 'ei', kind: 'external', entryCount: -1 });
    expect(b.broad).toBe(false);
    expect(b.entryCount).toBeNull();
  });

  it('recommends creating a dedicated ei folder', () => {
    const b = assessRootBreadth({ name: 'Documents', kind: 'internal', entryCount: 300 });
    expect(b.suggestName).toBe('ei');
    expect(broadRootNotice(b)).toMatch(/dedicated "ei" folder/);
    expect(broadRootNotice(b)).toMatch(/already holds 300 entries/);
  });

  it('never blocks: a broad root still returns a complete assessment', () => {
    const b = assessRootBreadth({ name: 'Documents', kind: 'internal', entryCount: 300 });
    expect(Object.keys(b).sort()).toEqual(['broad', 'entryCount', 'reasons', 'suggestName']);
  });
});
