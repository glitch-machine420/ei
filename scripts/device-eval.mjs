#!/usr/bin/env node
/** Evaluate one JS expression in the ei WebView and print the result. */
import { readFileSync } from 'node:fs';

const port = process.argv[2] ?? '9222';
let expression = process.argv[3];
if (expression?.startsWith('@')) expression = readFileSync(expression.slice(1), 'utf8');
if (!expression) {
  console.error('usage: device-eval.mjs <port> <expression>');
  process.exit(2);
}
const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
if (!page) {
  console.error('no page');
  process.exit(3);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
const value = await new Promise((resolve, reject) => {
  // Checks that exercise a pause/cancel path legitimately run for tens of seconds.
  const timer = setTimeout(() => reject(new Error('timeout')), Number(process.env.EI_EVAL_TIMEOUT_MS ?? 90000));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id === 1) {
      clearTimeout(timer);
      if (msg.result?.exceptionDetails) {
        reject(new Error(msg.result.exceptionDetails.text ?? 'exception'));
      } else {
        resolve(msg.result?.result?.value);
      }
    }
  };
  ws.send(
    JSON.stringify({
      id: 1,
      method: 'Runtime.evaluate',
      params: { expression, returnByValue: true, awaitPromise: true },
    }),
  );
});
console.log(typeof value === 'string' ? value : JSON.stringify(value));
ws.close();
