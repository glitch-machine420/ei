(async () => {
  // G3 seeded capture (detail): deterministic store state, background fetch
  // cannot overwrite within the capture window (seed does not schedule;
  // simulateFetch indexes with fixed content; no visibility toggles).
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(200);
    }
    return null;
  };
  window.__eiLibrary?.reset();
  window.__eiLibrary?.seed([
    { url: 'https://example.com/a', take: 'proof take one' },
    { url: 'https://apple.com/b', take: 'proof take two' },
  ]);
  const items0 = window.__eiLibrary?.items() ?? [];
  for (const it of items0) it.addedAt = 1797332130000;
  const body =
    '<!doctype html><html><head><title>Example Domain</title></head><body><article><h1>Example Domain</h1><p>Illustrative example text.</p></article></body></html>';
  let sim = null;
  if (items0[0]) {
    sim = await window.__eiLibrary.simulateFetch(items0[0].id, {
      'https://example.com/a': {
        status: 200,
        contentType: 'text/html; charset=utf-8',
        location: null,
        finalUrl: 'https://example.com/a',
        body,
        bytes: new TextEncoder().encode(body).length,
        timeout: false,
      },
    });
  }
  const now = new Date().toISOString();
  localStorage.setItem(
    'ei-session-v1',
    JSON.stringify({
      version: 1,
      savedAt: now,
      state: {
        id: 'g3cap', task: '', mode: 'ask', phase: 'done', statusLine: 'answered',
        planStatus: 'none',
        messages: [{ role: 'assistant', text: 'see lib-0001 for details' }],
        plan: null, writes: [], planWrites: [], toolResults: [], retrievedIds: [], events: [], dod: [],
      },
    }),
  );
  location.hash = '#/spark';
  await wait(1500);
  document.querySelector('[data-cite-id="lib-0001"]')?.click();
  const det = await until(() => document.querySelector('[data-testid="library-item-detail"]'));
  await wait(3500);
  document.activeElement?.blur();
  return JSON.stringify({ detailOpen: Boolean(det), simStatus: sim?.status ?? null });
})()
