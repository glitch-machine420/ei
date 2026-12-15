(async () => {
  // D0 P3: Library large-page proof on device.
  // (a) simulateFetch through the REAL pipeline with exact-size bodies:
  //     ~1.9MB page -> indexed; >2MB page -> failed 'body exceeds 2 MB'.
  // (b) REAL network fetches through the native transport: a ~1.2MB public
  //     page (indexed) and a multi-MB public page (honest too-large failure).
  // The debug seam is EI_DEBUG-only (twin build); no loopback fetch is used
  // because the SSRF guard blocks loopback by design.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 60000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(500);
    }
    return null;
  };
  const out = { hasLibraryHook: Boolean(window.__eiLibrary) };
  const lib = window.__eiLibrary;
  if (!lib) return JSON.stringify(out, null, 1);

  const item = (id) => lib.items().find((i) => i.id === id) ?? null;
  const statusOf = (id) => item(id)?.fetchStatus ?? null;

  const bigHtml = (targetBytes, marker) => {
    const head = `<html><head><title>LargePage ${marker}</title></head><body><article><h1>Large page ${marker}</h1><p>${marker} `;
    const tail = `</p></article></body></html>`;
    const fillerLen = Math.max(0, targetBytes - head.length - tail.length);
    return head + 'x'.repeat(fillerLen) + tail;
  };

  // (a1) near-cap simulated fetch -> indexed
  lib.reset();
  const near = lib.seed([{ url: 'https://large-near.example/page', take: 'near-cap proof' }]);
  const nearId = near.ids[0];
  const nearBody = bigHtml(1900000, 'NEARCAPMARKER');
  const nearOutcome = await lib.simulateFetch(nearId, {
    'https://large-near.example/page': {
      status: 200, contentType: 'text/html; charset=utf-8', location: null,
      finalUrl: 'https://large-near.example/page', body: nearBody,
      bytes: new TextEncoder().encode(nearBody).length, timeout: false,
    },
  });
  out.nearCapSimulated = {
    bodyBytes: new TextEncoder().encode(nearBody).length,
    outcomeStatus: nearOutcome?.status ?? null,
    itemStatus: statusOf(nearId),
    excerptHasMarker: Boolean(item(nearId)?.excerpt?.includes('NEARCAPMARKER') || item(nearId)?.title?.includes('NEARCAPMARKER')),
  };

  // (a2) over-cap simulated fetch -> failed body exceeds 2 MB
  const overId = lib.seed([{ url: 'https://large-over.example/page', take: 'over-cap proof' }]).ids[0];
  const overBody = bigHtml(2200000, 'OVERCAPMARKER');
  const overOutcome = await lib.simulateFetch(overId, {
    'https://large-over.example/page': {
      status: 200, contentType: 'text/html; charset=utf-8', location: null,
      finalUrl: 'https://large-over.example/page', body: overBody,
      bytes: new TextEncoder().encode(overBody).length, timeout: false,
    },
  });
  out.overCapSimulated = {
    bodyBytes: new TextEncoder().encode(overBody).length,
    outcomeStatus: overOutcome?.status ?? null,
    outcomeReason: overOutcome?.reason ?? null,
    itemStatus: statusOf(overId),
    itemReason: item(overId)?.error ?? null,
  };

  // (b) real network fetches via saveLink scheduling. Poll the store.
  const realNearUrl = 'https://en.wikipedia.org/wiki/Solar_System';
  const realOverUrl = 'https://en.wikipedia.org/wiki/List_of_highest-grossing_films';
  const addAndWait = async (url, timeoutMs) => {
    const before = new Set(lib.items().map((i) => i.id));
    lib.add(url, {});
    const found = await until(() => lib.items().find((i) => i.url === url && !before.has(i.id)), 10000);
    if (!found) return { url, error: 'item not created' };
    const done = await until(() => {
      const it = item(found.id);
      return it && it.fetchStatus !== 'pending' && it.fetchStatus !== 'fetching' ? it : null;
    }, timeoutMs);
    const it = done ?? item(found.id);
    return {
      url,
      id: it?.id ?? null,
      status: it?.fetchStatus ?? null,
      error: it?.error ?? null,
      title: it?.title ?? null,
      excerptBytes: it?.excerpt ? new TextEncoder().encode(it.excerpt).length : 0,
    };
  };
  out.realNear = await addAndWait(realNearUrl, 90000);
  out.realOver = await addAndWait(realOverUrl, 90000);
  out.counts = lib.counts();
  return JSON.stringify(out, null, 1);
})()
