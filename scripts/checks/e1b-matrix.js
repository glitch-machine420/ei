(async () => {
  // Every validation state against the fake provider server on the laptop.
  // The key is the canary, so a stray copy anywhere is a defect.
  const api = window.__eiProviders;
  const keys = window.__eiKeys;
  const CANARY = 'sk-ei-CANARY-0000';
  const out = { scenarios: {}, keyInfo: null, canaryInResults: false };
  const results = [];

  const run = async (name, opts, timeoutMs = 3000) => {
    const providerId = `e1b-${name}`;
    await api.saveKey({ providerId, key: CANARY });
    const info = await keys.keyInfo({ providerId });
    const r = await api.validate({ ...opts, keyRef: providerId, timeoutMs });
    out.scenarios[name] = {
      state: r.state,
      statusClass: r.statusClass,
      providerErrorType: r.providerErrorType,
      httpStatus: r.httpStatus,
      message: r.message,
      modelCount: r.models.length,
      models: r.models.slice(0, 4),
      keySaved: info.saved,
      last4: info.last4,
    };
    results.push(JSON.stringify(r));
    return r;
  };

  await run('valid', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/ok/v1' });
  await run('badKey401', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/bad/v1' });
  await run('forbidden403', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/forbidden/v1' });
  await run('rateLimited429', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/limited/v1' });
  await run('server500', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/server/v1' });
  await run('malformedHtml', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/html/v1' });
  await run('emptyModels', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/empty/v1' });
  await run('timeout', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/slow/v1' }, 3000);
  await run('slowButOk', { kind: 'custom', baseUrl: 'http://127.0.0.1:8787/delay/v1' }, 8000);
  await run('anthropic', { kind: 'anthropic', baseUrl: 'http://127.0.0.1:8787/ok' }, 8000);
  await run('gemini', { kind: 'gemini', baseUrl: 'http://127.0.0.1:8787/gemini' }, 8000);

  out.keyInfo = await keys.keyInfo({ providerId: 'e1b-valid' });
  out.canaryInResults = results.some((r) => r.includes(CANARY));
  out.keyNeverReturned = !JSON.stringify(out.keyInfo).includes(CANARY);

  for (const name of Object.keys(out.scenarios)) {
    await api.deleteKey({ providerId: `e1b-${name}` }).catch(() => {});
  }
  return JSON.stringify(out, null, 1);
})()
