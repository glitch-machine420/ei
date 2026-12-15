#!/usr/bin/env node
/**
 * G1 item 1 lint: the shared escaper rule.
 *
 * A. No local escaper definitions in UI code (the one esc() lives in
 *    src/core/escape.ts).
 * B. Ratchet: every ${...} interpolation in a UI template must either call
 *    esc()/escapeHtml() or be listed verbatim in scripts/escape-allowlist.txt
 *    (literal-only expressions reviewed by a human). New interpolations
 *    fail until allowlisted.
 *
 * Usage: node scripts/check-escape.mjs [dir] [--write-allowlist]
 * Exit 0 = clean, 1 = violations (listed).
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const writeAllow = args.includes('--write-allowlist');
const dir = args.find((a) => !a.startsWith('--')) ?? 'src/ui';
const allowlistPath = 'scripts/escape-allowlist.txt';

function normalize(expr) {
  return expr.replace(/\s+/g, ' ').trim();
}

function loadAllowlist() {
  if (!existsSync(allowlistPath)) return new Set();
  return new Set(
    readFileSync(allowlistPath, 'utf8')
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('#')),
  );
}

/**
 * Extract ${...} expressions that sit inside HTML-ish template literals
 * (literal text containing '<'). Plain data strings (notices, paths) are
 * skipped: their sinks must esc() when rendered, which the per-sink
 * interpolations in the HTML templates themselves enforce.
 */
function interpolations(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    if (src[i] === '$' && src[i + 1] === '{') {
      let depth = 1;
      let j = i + 2;
      let quote = null;
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (quote) {
          if (c === '\\') j++;
          else if (c === quote) quote = null;
        } else if (c === "'" || c === '"' || c === '`') {
          quote = c;
        } else if (c === '{') depth++;
        else if (c === '}') depth--;
        j++;
      }
      const expr = src.slice(i + 2, j - 1).trim();
      // HTML context: nearest backticks around this interpolation contain '<'.
      const open = src.lastIndexOf('`', i);
      const close = src.indexOf('`', j);
      const segment = src.slice(open + 1, close === -1 ? src.length : close);
      if (segment.includes('<')) out.push(expr);
      i = j;
    } else {
      i++;
    }
  }
  return out;
}

const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
const allowlist = loadAllowlist();
const violations = [];
const seen = new Set();

for (const file of files) {
  const path = join(dir, file);
  const src = readFileSync(path, 'utf8');
  if (/function\s+(esc|escapeHtml)\s*\(/.test(src)) {
    violations.push(`${path}: local escaper definition (use src/core/escape)`);
  }
  for (const expr of interpolations(src)) {
    if (expr.startsWith('esc(') || expr.startsWith('escapeHtml(')) continue;
    if (/^\d+$/.test(expr)) continue;
    if (writeAllow) {
      seen.add(normalize(expr));
      continue;
    }
    if (!allowlist.has(normalize(expr))) {
      violations.push(`${path}: unescaped interpolation \${${expr}} not allowlisted`);
    }
  }
}

if (writeAllow) {
  const lines = [...seen].sort();
  writeFileSync(
    allowlistPath,
    '# Literal-only interpolations reviewed as safe (no dynamic text).\n' +
      '# Add entries only after review; dynamic values must use esc().\n' +
      lines.join('\n') +
      '\n',
  );
  console.log(`allowlist written: ${lines.length} expressions`);
  process.exit(0);
}

if (violations.length) {
  console.log(`ESCAPE LINT FAIL (${violations.length}):`);
  for (const v of violations) console.log(`  ${v}`);
  process.exit(1);
}
console.log(`ESCAPE LINT PASS (${dir}, ${allowlist.size} allowlisted expressions)`);
