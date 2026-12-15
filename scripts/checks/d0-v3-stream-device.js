(async () => {
  // V3 device proof: RealProvider over the NATIVE streaming transport against
  // the local fake server (adb reverse 8787). Twin build only (loopback).
  const out = { hasRunChat: Boolean(window.__eiProviders?.runChat) };
  const ref = 'd0-v3-probe';
  const run = async (label, o) => {
    try {
      const r = await window.__eiProviders.runChat({ keyRef: ref, ...o });
      return { label, ...r, reply: r.reply ? {
        message: (r.reply.message ?? '').slice(0, 80),
        messageLength: (r.reply.message ?? '').length,
        toolCalls: r.reply.toolCalls ?? null,
        hasPlan: Boolean(r.reply.plan),
      } : null };
    } catch (e) {
      return { label, error: String(e && e.message ? e.message : e) };
    }
  };
  await window.__eiProviders.saveKey({ providerId: ref, key: 'd0-unauthenticated-probe' });
  try {
    out.results = [
      await run('openai-chat', {
        kind: 'custom', baseUrl: 'http://127.0.0.1:8787/stream', model: 'fake-1',
        task: 'Say hello', dialect: 'openai-chat', timeoutMs: 20000,
      }),
      await run('openai-tool', {
        kind: 'custom', baseUrl: 'http://127.0.0.1:8787/streamtool', model: 'fake-1',
        task: 'Search the library', dialect: 'openai-chat', timeoutMs: 20000,
      }),
      await run('anthropic', {
        kind: 'anthropic', baseUrl: 'http://127.0.0.1:8787/streamanthropic', model: 'fake-1',
        task: 'Say hello', dialect: 'anthropic-messages', timeoutMs: 20000,
      }),
      await run('gemini', {
        kind: 'gemini', baseUrl: 'http://127.0.0.1:8787/streamgemini', model: 'fake-1',
        task: 'Say hello', dialect: 'gemini', timeoutMs: 20000,
      }),
      await run('bigstream', {
        kind: 'custom', baseUrl: 'http://127.0.0.1:8787/bigstream', model: 'fake-1',
        task: 'Stream a lot', dialect: 'openai-chat', timeoutMs: 30000,
      }),
    ];
  } finally {
    try { await window.__eiProviders.deleteKey({ providerId: ref }); } catch {}
  }
  return JSON.stringify(out, null, 1);
})()
