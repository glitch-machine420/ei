#!/usr/bin/env node
/**
 * Dump the rendered WebView text of the running ei app via Chrome DevTools
 * Protocol. Used as device proof when uiautomator cannot see inside the
 * WebView.
 *
 * Usage: node scripts/device-dom.mjs [port]
 * Requires: adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>
 */
const port = process.argv[2] ?? '9222';

const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
if (!page) {
  console.error('no debuggable page found');
  process.exit(2);
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
const result = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('CDP timeout')), 10000);
  ws.onopen = () => {
    ws.send(
      JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression:
            'JSON.stringify({text: document.body.innerText, stamp: (document.querySelector(".ei-stamp")||{}).innerText||"", title: document.title})',
          returnByValue: true,
        },
      }),
    );
  };
  ws.onmessage = (ev) => {
    clearTimeout(timer);
    const msg = JSON.parse(ev.data);
    if (msg.id === 1) resolve(msg.result?.result?.value);
  };
  ws.onerror = (e) => reject(e instanceof Error ? e : new Error('CDP socket error'));
});

ws.close();
if (!result) {
  console.error('empty CDP result');
  process.exit(3);
}
const parsed = JSON.parse(result);
console.log('TITLE:', parsed.title);
console.log('STAMP:', parsed.stamp.replace(/\n/g, ' / '));
console.log('TEXT:');
console.log(parsed.text);
