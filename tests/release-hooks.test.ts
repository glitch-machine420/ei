import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * Release-gate regression test.
 *
 * The doc is the source of truth for which test-only hooks exist. This test
 * builds the app twice — once as a twin/debug bundle, once with EI_RELEASE=1 —
 * and asserts that every listed hook is present in the debug bundle (so the
 * check cannot pass because a hook was quietly deleted) and absent from the
 * release bundle (so a hook cannot ship).
 */

const ROOT = resolve(__dirname, '..');
const DOC = join(ROOT, 'docs/ei/RELEASE_GATES.md');
const RELEASE_OUT = join(ROOT, 'dist-release-check');
const DEBUG_OUT = join(ROOT, 'dist-debug-check');

function listedHooks(): string[] {
  const text = readFileSync(DOC, 'utf8');
  const matches = text.match(/`__ei[A-Za-z0-9_]+`/g) ?? [];
  return [...new Set(matches.map((m) => m.slice(1, -1)))];
}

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

describe('release gate: test hooks never ship', () => {
  afterAll(() => {
    rmSync(RELEASE_OUT, { recursive: true, force: true });
    rmSync(DEBUG_OUT, { recursive: true, force: true });
  });

  it('lists at least one hook in the doc', () => {
    const hooks = listedHooks();
    expect(hooks.length).toBeGreaterThan(0);
    expect(hooks).toContain('__eiWorkspace');
  });

  it(
    'keeps every listed hook out of the release bundle, and in the debug bundle',
    () => {
      const hooks = listedHooks();
      build(DEBUG_OUT, false);
      build(RELEASE_OUT, true);

      const debug = bundleText(DEBUG_OUT);
      const release = bundleText(RELEASE_OUT);

      // Control: the bundles really were produced and are the same app.
      expect(debug.length).toBeGreaterThan(1000);
      expect(release.length).toBeGreaterThan(1000);
      expect(release).toContain('evolving intelligence');

      for (const hook of hooks) {
        expect(debug, `debug bundle should expose ${hook} for the device harness`).toContain(hook);
        expect(release, `release bundle must not contain the hook ${hook}`).not.toContain(hook);
      }
    },
    180_000,
  );
});
