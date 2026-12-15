import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * G1 item 1: the shared-escaper lint must (a) pass on the real UI tree and
 * (b) fire on a planted unescaped interpolation in a scratch file.
 */

const ROOT = resolve(__dirname, '..');
const SCRIPT = join(ROOT, 'scripts/check-escape.mjs');

function runLint(dir: string): { status: number; out: string } {
  try {
    const out = execFileSync('node', [SCRIPT, dir], { cwd: ROOT, encoding: 'utf8' });
    return { status: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string };
    return { status: err.status ?? 1, out: err.stdout ?? '' };
  }
}

describe('escape lint (shared escaper rule)', () => {
  it('passes on src/ui (zero local escaper copies)', () => {
    const { status, out } = runLint(join(ROOT, 'src/ui'));
    expect(out).toContain('ESCAPE LINT PASS');
    expect(status).toBe(0);
  });

  it('fires on a planted unescaped interpolation', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ei-escape-lint-'));
    writeFileSync(
      join(dir, 'planted.ts'),
      "export function evil(user: { name: string }) {\n  return `<div>${user.name}</div>`;\n}\n",
    );
    const { status, out } = runLint(dir);
    expect(status).toBe(1);
    expect(out).toContain('ESCAPE LINT FAIL');
    expect(out).toContain('user.name');
  });

  it('fires on a planted local escaper copy', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ei-escape-lint-'));
    writeFileSync(
      join(dir, 'copy.ts'),
      "function esc(s: string) { return s; }\nexport const x = esc('hi');\n",
    );
    const { status, out } = runLint(dir);
    expect(status).toBe(1);
    expect(out).toContain('local escaper definition');
  });
});
