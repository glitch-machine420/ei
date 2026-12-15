(async () => {
  // D0 P3: real unauthenticated provider validation through the app's own path
  // (__eiProviders.validate + raw __eiProviders.httpGet). The native bridge
  // refuses keyless requests, so a clearly-fake probe key is saved per
  // provider (deleted at the end). No real credential is used; verdicts are
  // the real endpoints' answers to a bogus key. OpenRouter's public models
  // body is measured (byte length + sha256 of the UTF-8 body the JS layer
  // received, truncated flag, status).
  const out = {};
  const sha256hex = async (text) => {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  const defaults = {
    openai: 'https://api.openai.com/v1',
    anthropic: 'https://api.anthropic.com',
    gemini: 'https://generativelanguage.googleapis.com',
    openrouter: 'https://openrouter.ai/api/v1',
  };
  const kinds = ['openai', 'anthropic', 'gemini', 'openrouter'];
  out.hasProvidersHook = Boolean(window.__eiProviders?.validate);

  out.results = [];
  for (const kind of kinds) {
    const ref = `d0-probe-${kind}`;
    try {
      await window.__eiProviders.saveKey({ providerId: ref, key: 'd0-unauthenticated-probe' });
      const v = await window.__eiProviders.validate({ kind, baseUrl: defaults[kind], keyRef: ref, timeoutMs: 20000 });
      out.results.push({
        kind,
        state: v.state,
        statusClass: v.statusClass,
        httpStatus: v.httpStatus,
        providerErrorType: v.providerErrorType,
        message: v.message,
        modelsCount: v.models.length,
      });
    } catch (e) {
      out.results.push({ kind, error: String(e && e.message ? e.message : e) });
    } finally {
      try { await window.__eiProviders.deleteKey({ providerId: ref }); } catch {}
    }
  }

  try {
    const ref = 'd0-probe-openrouter';
    await window.__eiProviders.saveKey({ providerId: ref, key: 'd0-unauthenticated-probe' });
    const res = await window.__eiProviders.httpGet({
      providerId: ref,
      url: defaults.openrouter + '/models',
      keyHeaderName: 'Authorization',
      keyHeaderPrefix: 'Bearer ',
      headers: {},
      timeoutMs: 20000,
    });
    const body = res.body ?? '';
    out.openrouterRaw = {
      status: res.status,
      ms: res.ms,
      truncated: res.truncated === true,
      jsBodyBytes: new TextEncoder().encode(body).length,
      jsBodySha256: await sha256hex(body),
      parsedModels: (() => { try { return JSON.parse(body).data?.length ?? null; } catch { return null; } })(),
    };
    await window.__eiProviders.deleteKey({ providerId: ref });
  } catch (e) {
    out.openrouterRawError = String(e && e.message ? e.message : e);
  }
  return JSON.stringify(out, null, 1);
})()
