import { describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(__dirname, '..');

describe('hold-out harness dry-run (D0 Task 0.4)', () => {
  it('validates a fresh set without writing a marker or running evaluation', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ei-holdout-dry-'));
    try {
      const setFile = join(dir, 'fresh-set.ts');
      const markerDir = join(dir, 'consumed');
      writeFileSync(setFile, 'export const cases = [];\n');
      const res = spawnSync('bash', [join(ROOT, 'scripts/holdout.sh'), 'D0-TEST', 'future', '--dry-run'], {
        cwd: ROOT,
        env: { ...process.env, EI_HOLDOUT_FILE: setFile, EI_HOLDOUT_MARKER_DIR: markerDir },
        encoding: 'utf8',
      });
      expect(res.status).toBe(0);
      expect(res.stdout).toMatch(/dry-run OK/);
      expect(res.stdout).toContain('not consumed');
      expect(res.stdout).toContain('evaluation not run');
      // No marker directory/file was created and no ledger/evidence was written.
      expect(existsSync(markerDir)).toBe(false);
      const ledger = readFileSync(join(ROOT, 'evidence/LEDGER.md'), 'utf8');
      expect(ledger).not.toContain('D0-TEST');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a dry-run when the set is already consumed, without consuming anything', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ei-holdout-dry-'));
    try {
      const setFile = join(dir, 'set.ts');
      const markerDir = join(dir, 'consumed');
      writeFileSync(setFile, 'export const cases = [1];\n');
      const sha = execFileSync('sha256sum', [setFile], { encoding: 'utf8' }).split(' ')[0];
      execFileSync('mkdir', ['-p', markerDir]);
      writeFileSync(join(markerDir, `future-${sha}.json`), '{"consumedAt":"2026-01-01T00:00:00Z"}\n');
      const res = spawnSync('bash', [join(ROOT, 'scripts/holdout.sh'), 'D0-TEST', 'future', '--dry-run'], {
        cwd: ROOT,
        env: { ...process.env, EI_HOLDOUT_FILE: setFile, EI_HOLDOUT_MARKER_DIR: markerDir },
        encoding: 'utf8',
      });
      expect(res.status).toBe(1);
      expect(res.stdout).toMatch(/REFUSING/);
      expect(readdirSync(markerDir)).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a malformed set name and a missing file before any marker write', () => {
    const badSet = spawnSync('bash', [join(ROOT, 'scripts/holdout.sh'), 'D0-TEST', 'unknown', '--dry-run'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    expect(badSet.status).toBe(2);
    const dir = mkdtempSync(join(tmpdir(), 'ei-holdout-dry-'));
    try {
      const res = spawnSync('bash', [join(ROOT, 'scripts/holdout.sh'), 'D0-TEST', 'future', '--dry-run'], {
        cwd: ROOT,
        env: { ...process.env, EI_HOLDOUT_FILE: join(dir, 'missing.ts'), EI_HOLDOUT_MARKER_DIR: join(dir, 'consumed') },
        encoding: 'utf8',
      });
      expect(res.status).toBe(2);
      expect(res.stderr).toMatch(/does not exist/);
      expect(existsSync(join(dir, 'consumed'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('library-measure dry-run validates without consuming the sealed set', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ei-library-dry-'));
    try {
      const setFile = join(dir, 'sealed.json');
      const markerDir = join(dir, 'consumed');
      writeFileSync(setFile, '{"sealed":[]}\n');
      const res = spawnSync('bash', [join(ROOT, 'scripts/library-measure.sh'), 'D0-TEST', '--dry-run'], {
        cwd: ROOT,
        env: { ...process.env, EI_LIBRARY_SEALED_FILE: setFile, EI_LIBRARY_MARKER_DIR: markerDir },
        encoding: 'utf8',
      });
      expect(res.status).toBe(0);
      expect(res.stdout).toMatch(/dry-run OK/);
      expect(existsSync(markerDir)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
