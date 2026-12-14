#!/usr/bin/env node
/**
 * Polls a uiautomator dump for a node whose text/content-desc matches a regex
 * and taps its centre. Used to drive native dialogs (SAF picker, permission
 * confirmation) that the WebView CDP cannot reach.
 *
 * Usage: node scripts/device-tap-text.mjs <serial> <regex> [timeoutMs]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const serial = process.argv[2];
const pattern = new RegExp(process.argv[3] ?? '.', 'i');
const timeout = Number(process.argv[4] ?? 15000);

const adb = (...args) => execFileSync('adb', ['-s', serial, ...args], { encoding: 'utf8' });

function findNode(xml) {
  const nodeRe = /<node\b[^>]*>/g;
  let m;
  while ((m = nodeRe.exec(xml))) {
    const tag = m[0];
    const text = /text="([^"]*)"/.exec(tag)?.[1] ?? '';
    const desc = /content-desc="([^"]*)"/.exec(tag)?.[1] ?? '';
    const label = `${text} ${desc}`.trim();
    if (!label || !pattern.test(label)) continue;
    const bounds = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(tag);
    if (!bounds) continue;
    const [, x1, y1, x2, y2] = bounds.map(Number);
    if (x2 - x1 < 2 || y2 - y1 < 2) continue;
    return { label, x: Math.round((x1 + x2) / 2), y: Math.round((y1 + y2) / 2) };
  }
  return null;
}

const start = Date.now();
while (Date.now() - start < timeout) {
  adb('shell', 'uiautomator', 'dump', '/sdcard/ei-tap.xml');
  const xml = adb('exec-out', 'cat', '/sdcard/ei-tap.xml');
  const node = findNode(xml);
  if (node) {
    adb('shell', 'input', 'tap', String(node.x), String(node.y));
    writeFileSync('/tmp/ei-last-tap.json', JSON.stringify(node));
    console.log(`tapped "${node.label}" at ${node.x},${node.y}`);
    process.exit(0);
  }
  execFileSync('sleep', ['0.4']);
}
console.error(`no node matching ${pattern} within ${timeout}ms`);
process.exit(4);
