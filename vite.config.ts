import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

function git(cmd: string, fallback: string): string {
  try {
    return execSync(cmd, { encoding: 'utf8' }).trim();
  } catch {
    return fallback;
  }
}

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const head = git('git rev-parse --short HEAD', 'no-git');
const fullHead = git('git rev-parse HEAD', 'no-git');
// Generated outputs and the evidence ledger are rebuilt/appended after every
// build; they must not make a source-clean build look dirty.
const dirty =
  git(
    'git status --porcelain -- . ":(exclude)evidence" ":(exclude)artifacts" ":(exclude)dist"',
    '',
  ).length > 0;
const stamp = {
  version: pkg.version,
  head,
  fullHead,
  dirty,
  builtAt: new Date().toISOString(),
  appId: process.env.EI_APP_ID ?? 'com.ei.agent',
};

export default defineConfig({
  base: './',
  define: {
    __EI_STAMP__: JSON.stringify(stamp),
    // Test-only seams exist only while this is true. `EI_RELEASE=1 npm run build`
    // produces a bundle in which every `if (EI_DEBUG)` block is dead code.
    __EI_DEBUG__: JSON.stringify(process.env.EI_RELEASE !== '1'),
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
  },
  server: { host: '127.0.0.1', port: 5173 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
});
