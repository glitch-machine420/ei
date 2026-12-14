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
const dirty = git('git status --porcelain', '').length > 0;
const stamp = {
  version: pkg.version,
  head,
  fullHead,
  dirty,
  builtAt: new Date().toISOString(),
  appId: 'com.ei.agent',
};

export default defineConfig({
  base: './',
  define: {
    __EI_STAMP__: JSON.stringify(stamp),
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
