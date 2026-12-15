import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * V2 gate (D-042): the mock brain and demo data must never ship in a release
 * bundle. Builds twin and release bundles and scans for strings that only
 * exist in the mock/demo paths (MockProvider canned replies, mock model id,
 * debug-only mock labelling). Mirrors tests/release-hooks.test.ts.
 */

const ROOT = resolve(__dirname, '..');
const RELEASE_OUT = join(ROOT, 'dist-release-mock-check');
const DEBUG_OUT = join(ROOT, 'dist-debug-mock-check');

const MOCK_MARKERS = [
  'offline mock provider',
  'mock-1',
  'provider: mock (demo)',
  'Mock 1',
];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (/\.(js|css|html|json)$/.test(name)) out.push(p);
  }
  return out;
}

function bundleText(dir: string): string {
  return walk(dir)
    .map((p) => readFileSync(p, 'utf8'))
    .join('\n');
}

function build(outDir: string, release: boolean): void {
  execFileSync('npx', ['vite', 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: ROOT,
    env: { ...process.env, EI_RELEASE: release ? '1' : '0' },
    stdio: 'pipe',
  });
}

describe('release gate: mock brain never ships (V2)', () => {
  afterAll(() => {
    rmSync(RELEASE_OUT, { recursive: true, force: true });
    rmSync(DEBUG_OUT, { recursive: true, force: true });
  });

  it(
    'keeps every mock marker out of the release bundle, and in the debug bundle',
    () => {
      build(DEBUG_OUT, false);
      build(RELEASE_OUT, true);

      const debug = bundleText(DEBUG_OUT);
      const release = bundleText(RELEASE_OUT);

      expect(debug.length).toBeGreaterThan(1000);
      expect(release.length).toBeGreaterThan(1000);
      expect(release).toContain('evolving intelligence');

      for (const marker of MOCK_MARKERS) {
        expect(debug, `debug bundle should contain mock marker ${marker}`).toContain(marker);
        expect(release, `release bundle must not contain mock marker ${marker}`).not.toContain(marker);
      }
    },
    180_000,
  );
});
