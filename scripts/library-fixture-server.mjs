#!/usr/bin/env node
/**
 * Local fake web server for library retrieval measurement (E4b T5).
 * Serves the fixture pages from src/library/fixture-data.json on 127.0.0.1 only.
 * No live web is used. Usage: node scripts/library-fixture-server.mjs [port]
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const data = JSON.parse(readFileSync(join(root, 'src/library/fixture-data.json'), 'utf8'));
const port = Number(process.argv[2] ?? 18991);

function page(doc) {
  const paragraphs = doc.body
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<p>${s}.</p>`)
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${doc.title}</title>
<meta property="og:title" content="${doc.title}">
<link rel="icon" href="/favicon.ico">
</head><body><article><h1>${doc.title}</h1>${paragraphs}</article></body></html>`;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
    return;
  }
  const m = /^\/doc\/([a-z0-9-]+)$/.exec(url.pathname);
  if (m) {
    const doc = data.docs.find((d) => d.slug === m[1]);
    if (!doc) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(page(doc));
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`library fixture server ready on http://127.0.0.1:${port} (${data.docs.length} docs)`);
});

const stop = () => server.close(() => process.exit(0));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
