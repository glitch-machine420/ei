(async () => {
  // D0 P3: device regression for the OpenRouter transport bug. The local fake
  // server (scripts/fake-provider.mjs, /big/) returns a >=1.5MB models list
  // over `adb reverse`. The app's own validation path (custom kind) and the
  // raw bridge must deliver it whole: no 512KB truncation.
  const out = { hasProvidersHook: Boolean(window.__eiProviders?.validate) };
  const sha256hex = async (text) => {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  const ref = 'd0-probe-bigbody';
  try { await window.__eiProviders.saveKey({ providerId: ref, key: 'd0-unauthenticated-probe' }); } catch {}
  try {
    const v = await window.__eiProviders.validate({
      kind: 'custom',
      baseUrl: 'http://127.0.0.1:8787/big',
      keyRef: ref,
      timeoutMs: 30000,
    });
    out.validate = {
      state: v.state, statusClass: v.statusClass, httpStatus: v.httpStatus,
      message: v.message, modelsCount: v.models.length,
      firstModel: v.models[0] ?? null, lastModel: v.models[v.models.length - 1] ?? null,
    };
  } catch (e) {
    out.validateError = String(e && e.message ? e.message : e);
  }
  try {
    const res = await window.__eiProviders.httpGet({
      providerId: ref,
      url: 'http://127.0.0.1:8787/big/models',
      keyHeaderName: 'Authorization',
      keyHeaderPrefix: 'Bearer ',
      headers: {},
      timeoutMs: 30000,
    });
    const body = res.body ?? '';
    out.raw = {
      status: res.status,
      truncated: res.truncated === true,
      jsBodyBytes: new TextEncoder().encode(body).length,
      jsBodySha256: await sha256hex(body),
    };
  } catch (e) {
    out.rawError = String(e && e.message ? e.message : e);
  }
  try { await window.__eiProviders.deleteKey({ providerId: ref }); } catch {}
  return JSON.stringify(out, null, 1);
})()
