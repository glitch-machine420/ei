#!/usr/bin/env node
/**
 * Fake provider server for device proofs. Never makes a real request and never
 * stores or prints a key: the Authorization/x-api-key header is masked before it
 * reaches stdout.
 *
 * Usage: node scripts/fake-provider.mjs [port]
 * Then on the laptop: adb reverse tcp:8787 tcp:8787
 *
 * Routes (prefix selects the behaviour, so one server proves every state):
 *   /ok/v1/models        200 + three models
 *   /bad/v1/models       401 invalid_api_key
 *   /forbidden/v1/models 403 permission_error
 *   /limited/v1/models   429 rate_limit_error
 *   /server/v1/models    500 server_error
 *   /html/v1/models      200 with HTML (not JSON)
 *   /empty/v1/models     200 with an empty data array
 *   /slow/v1/models      200 after 6s (client should time out first)
 *   /delay/v1/models     200 after 1.5s (slow but successful)
 *   /gemini/v1beta/models 200 Gemini-shaped body
 */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

// D0 C2 regression body: >= 1.5 MB valid OpenAI-style models list (the real
// OpenRouter list is ~936 KB; this proves the transport does not stop at the
// old 512 KB cap). Deterministic: same bytes every run.
function buildBigBody() {
  const data = [];
  for (let i = 0; i < 16000; i++) {
    data.push({ id: `fake-model-${String(i).padStart(6, '0')}`, object: 'model' });
  }
  let body = JSON.stringify({ object: 'list', data });
  const padTarget = 1650000;
  if (body.length < padTarget) {
    const padLen = padTarget - body.length - 32;
    body = JSON.stringify({ object: 'list', data, pad: 'p'.repeat(Math.max(0, padLen)) });
  }
  return body;
}
const BIG_BODY = buildBigBody();
const BIG_SHA256 = createHash('sha256').update(BIG_BODY).digest('hex');

const port = Number(process.argv[2] ?? 8787);

const MODELS = [
  { id: 'gpt-4o', object: 'model' },
  { id: 'gpt-4o-mini', object: 'model' },
  { id: 'whisper-1', object: 'model' },
];

function mask(value) {
  if (!value) return '(none)';
  const v = String(value);
  const bare = v.replace(/^Bearer\s+/i, '');
  return `${v.startsWith('Bearer ') ? 'Bearer ' : ''}····${bare.slice(-4)} (len ${v.length})`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  const bodyChunks = [];
  for await (const chunk of req) bodyChunks.push(chunk);
  const body = Buffer.concat(bodyChunks).toString('utf8');
  console.log(
    JSON.stringify({
      method: req.method,
      path: url.pathname,
      authorization: mask(req.headers.authorization),
      apiKey: mask(req.headers['x-api-key']),
      googKey: mask(req.headers['x-goog-api-key']),
      anthropicVersion: req.headers['anthropic-version'] ?? null,
      bodyBytes: body.length,
      query: url.search ? Object.keys(Object.fromEntries(url.searchParams)) : [],
    }),
  );

  const send = (status, payload, type = 'application/json') => {
    res.writeHead(status, { 'content-type': type });
    res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
  };

  const p = url.pathname;
  if (p.startsWith('/big/')) return send(200, BIG_BODY);
  if (p.startsWith('/ok/')) return send(200, { object: 'list', data: MODELS });
  if (p.startsWith('/gemini/')) {
    return send(200, {
      models: [
        { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
      ],
    });
  }
  if (p.startsWith('/bad/')) return send(401, { error: { type: 'invalid_api_key', message: 'Incorrect API key provided' } });
  if (p.startsWith('/forbidden/')) return send(403, { error: { type: 'permission_error', message: 'This key lacks access' } });
  if (p.startsWith('/limited/')) return send(429, { error: { type: 'rate_limit_error', message: 'Rate limit reached' } });
  if (p.startsWith('/server/')) return send(500, { error: { type: 'server_error', message: 'Upstream exploded' } });
  if (p.startsWith('/html/')) return send(200, '<html>not what you expected</html>', 'text/html');
  if (p.startsWith('/empty/')) return send(200, { object: 'list', data: [] });
  if (p.startsWith('/slow/')) {
    await sleep(6000);
    return send(200, { object: 'list', data: MODELS });
  }
  if (p.startsWith('/delay/')) {
    await sleep(1500);
    return send(200, { object: 'list', data: MODELS });
  }
  return send(404, { error: { type: 'not_found', message: `no route ${p}` } });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`fake provider listening on http://127.0.0.1:${port}`);
  console.log(`big-body bytes=${Buffer.byteLength(BIG_BODY)} sha256=${BIG_SHA256}`);
});
