import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { WORDMARK_PATH, WORDMARK_DOT, wordmarkSvg } from '../src/identity/wordmark';
import { DEFAULT_FLAGS } from '../src/core/config';

const ROOT = new URL('..', import.meta.url).pathname;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe('identity', () => {
  it('lowercase ei only in the wordmark', () => {
    const svg = wordmarkSvg();
    expect(svg).toContain('aria-label="ei"');
    expect(svg).not.toMatch(/aria-label="(EI|Ei|eI)"/);
  });

  it('wordmark is a connected stroke plus a detached dot, no sparkle imagery', () => {
    const svg = wordmarkSvg();
    expect(WORDMARK_PATH.split('C').length).toBeGreaterThan(3);
    expect(WORDMARK_DOT.r).toBeGreaterThan(0);
    expect(svg).not.toMatch(/star|sparkle|✦|✨/i);
    expect(svg).toContain('stroke="currentColor"');
  });

  it('has the evolution kill switch defaulting to a defined state', () => {
    expect(DEFAULT_FLAGS.evolution.enabled).toBe(true);
    expect(DEFAULT_FLAGS.trace.consent).toBe('unset');
  });
});

describe('shipped code hygiene', () => {
  const files = [
    ...walk(join(ROOT, 'src')),
    ...walk(join(ROOT, 'android/app/src/main/res')),
    join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
    join(ROOT, 'index.html'),
    join(ROOT, 'capacitor.config.json'),
    join(ROOT, 'package.json'),
  ].filter((f) => !f.includes('assets/public'));

  it('contains no inherited product name or package id', () => {
    const offenders: string[] = [];
    for (const f of files) {
      if (!/\.(ts|css|html|xml|json)$/.test(f)) continue;
      const text = readFileSync(f, 'utf8');
      if (/space\s*diver|matey/i.test(text) || /spacediver|com\.matey/i.test(text)) {
        offenders.push(relative(ROOT, f));
      }
    }
    expect(offenders).toEqual([]);
  });
});
