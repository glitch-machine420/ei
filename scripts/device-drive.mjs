#!/usr/bin/env node
/**
 * Drives the ei spark screen on the device through Chrome DevTools Protocol and
 * captures a screenshot at each decision point. Used for the E1 gate: approve a
 * hunk diff and reject another, with device proof for both.
 *
 * Usage: node scripts/device-drive.mjs <port> <outDir>
 */
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const port = process.argv[2] ?? '9222';
const outDir = process.argv[3] ?? 'evidence/device';
const serial = process.argv[4] ?? '';

const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
if (!page) {
  console.error('no debuggable page');
  process.exit(2);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});

let seq = 0;
const waiting = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && waiting.has(msg.id)) {
    const { resolve, reject } = waiting.get(msg.id);
    waiting.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  }
};

function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (waiting.has(id)) {
        waiting.delete(id);
        reject(new Error(`timeout: ${method}`));
      }
    }, 15000);
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text ?? 'evaluate failed');
  return r.result?.value;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(expr, label, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expr)) return;
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${label}`);
}

// Use adb screencap rather than Page.captureScreenshot: the latter hangs on
// this WebView when the renderer is mid-frame.
async function shot(name) {
  const args = serial ? ['-s', serial] : [];
  const png = execFileSync('adb', [...args, 'exec-out', 'screencap', '-p'], {
    maxBuffer: 32 * 1024 * 1024,
  });
  writeFileSync(`${outDir}/${name}.png`, png);
  console.log(`shot: ${outDir}/${name}.png`);
}

const text = 'document.body.innerText';

async function dump(name) {
  const body = await evaluate(text);
  writeFileSync(`${outDir}/${name}.txt`, body + '\n');
  console.log(`== ${name} ==`);
  console.log(body.split('\n').filter(Boolean).slice(-14).join('\n'));
}

await send('Page.enable');
await send('Runtime.enable');

// --- approve flow -----------------------------------------------------------
await evaluate(`location.hash = '#/spark'`);
await sleep(400);
await evaluate(`(() => {
  const t = document.getElementById('ei-task');
  t.value = 'make a greeting';
  t.dispatchEvent(new Event('input', {bubbles:true}));
  document.querySelector('[data-action="run"]').click();
  return true;
})()`);
await waitFor(`!!document.querySelector('[data-testid="plan-card"]')`, 'plan card');
await shot('e1-1-plan');
await evaluate(`document.querySelector('[data-action="approve-plan"]').click()`);
await waitFor(`!!document.querySelector('[data-testid="write-card"]')`, 'write card');
await shot('e1-2-write-gate');
await evaluate(`document.querySelector('[data-action="approve-write"]').click()`);
await waitFor(`document.querySelector('[data-testid="status"]').innerText.startsWith('done')`, 'green checklist');
await dump('e1-3-approved');
await shot('e1-4-approved');

// --- reject flow ------------------------------------------------------------
await evaluate(`(() => {
  const t = document.getElementById('ei-task');
  t.value = 'make a rejected write';
  t.dispatchEvent(new Event('input', {bubbles:true}));
  document.querySelector('[data-action="run"]').click();
  return true;
})()`);
await waitFor(`!!document.querySelector('[data-testid="plan-card"]')`, 'plan card (reject run)');
await evaluate(`document.querySelector('[data-action="approve-plan"]').click()`);
await waitFor(`!!document.querySelector('[data-testid="write-card"]')`, 'write card (reject run)');
await evaluate(`document.querySelector('[data-action="reject-write"]').click()`);
await waitFor(`document.querySelector('[data-testid="status"]').innerText.includes('rejected')`, 'rejected status');
await dump('e1-5-rejected');
await shot('e1-6-rejected');

// Prove the rejected file is absent from the workspace shown to the user.
const workspace = await evaluate(`document.querySelector('[data-testid="dod"]')?.innerText ?? ''`);
console.log('DOD AFTER REJECT:');
console.log(workspace);

ws.close();
