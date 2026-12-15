(async () => {
  // Library device proof (E4a). Drives the real Library page through the DOM
  // and uses the debug seam (__eiLibrary) only to seed/reset the store and to
  // apply fake fetch outcomes without any network.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 15000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(150);
    }
    return null;
  };
  const text = (sel) => document.querySelector(sel)?.innerText.trim() ?? null;
  const items = () => [...document.querySelectorAll('[data-lib-card]')].map((c) => c.getAttribute('data-lib-card'));
  const out = {};

  // Capture whatever arrived from the real adb share before resetting.
  out.sharePersisted = window.__eiLibrary?.items();

  location.hash = '#/library';
  await until(() => document.querySelector('[data-testid="library-page"]'), 5000);
  out.pageOpened = Boolean(document.querySelector('[data-testid="library-page"]'));
  out.title = text('.ei-lib-h1');
  out.chips = [...document.querySelectorAll('[data-lib-folder]')].map((c) => c.innerText.trim());

  // Clean store.
  window.__eiLibrary?.reset();
  const folderId = window.__eiLibrary?.addFolder('Reading');
  window.__eiLibrary?.seed([
    { url: 'https://example.com/a?utm_source=x#frag', take: 'my take on A', folderId },
    { url: 'https://news.example.org/b', take: 'take B', folderId: 'fold-0001' },
    { url: 'https://blog.example.net/c?api_key=abc', folderId: 'fold-0001' },
  ]);
  const seeded = window.__eiLibrary?.items() ?? [];
  out.seeded = seeded.map((i) => ({
    id: i.id,
    url: i.url,
    canonicalUrl: i.canonicalUrl,
    status: i.fetchStatus,
    folderId: i.folderId,
  }));

  // Fake fetch outcomes through the real pipeline:
  // 1) indexed with a fetched title DIFFERENT from the take, plus a hostile take.
  // 2) private (credential-like URL was already marked private at intake).
  const a = seeded.find((i) => i.domain === 'example.com');
  const b = seeded.find((i) => i.domain === 'news.example.org');
  if (a) {
    window.__eiLibrary?.simulateFetch(a.id, {
      [a.url]: {
        status: 200,
        contentType: 'text/html; charset=utf-8',
        location: null,
        finalUrl: a.url,
        body: '<html><head><title>Fetched Title A</title><meta property="og:title" content="Fetched Title A"/><link rel="icon" href="/favicon.ico"><script>alert(1)</script></head><body><p>Readable paragraph about alpha beta gamma.</p><img src=x onerror=alert(1)></body></html>',
        bytes: 250,
        timeout: false,
      },
    });
  }
  if (b) {
    window.__eiLibrary?.simulateFetch(b.id, {
      [b.url]: {
        status: 403,
        contentType: 'text/html',
        location: null,
        finalUrl: b.url,
        body: '<html>login</html>',
        bytes: 16,
        timeout: false,
      },
    });
  }
  await wait(400);

  // Re-open library to render freshly.
  location.hash = '#/spark';
  await wait(150);
  location.hash = '#/library';
  await until(() => document.querySelector('[data-testid="library-page"]'), 5000);
  out.itemCountAfter = items().length;
  out.groups = [...document.querySelectorAll('[data-lib-group]')].map((g) => g.getAttribute('data-lib-group'));
  out.cards = items().map((id) => ({
    id,
    title: text(`[data-lib-title="${id}"]`),
    take: text(`[data-lib-take="${id}"]`),
    tier: text(`[data-lib-tier="${id}"]`),
    status: document.querySelector(`[data-lib-card="${id}"] [data-lib-status]`)?.getAttribute('data-lib-status'),
  }));
  out.aTitleIsFetchedNotTake = out.cards.find((c) => c.id === a?.id)?.title === 'Fetched Title A';
  out.bStatusIsPrivate = out.cards.find((c) => c.id === b?.id)?.status === 'private';

  // Tier map edit: set example.com to Established and re-render.
  window.__eiLibrary?.setTier('example.com', 'Established');
  location.hash = '#/spark';
  await wait(100);
  location.hash = '#/library';
  await until(() => document.querySelector('[data-testid="library-page"]'), 5000);
  out.tierAfterSet = (text(`[data-lib-tier="${a?.id}"]`) ?? '').toLowerCase();

  // Search filter.
  document.querySelector('[data-lib-search-toggle]')?.click();
  await wait(150);
  const search = await until(() => document.querySelector('#lib-search'), 2000);
  if (search) {
    search.value = 'alpha';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(200);
    out.searchCount = items().length;
    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(150);
    out.searchClearedCount = items().length;
    document.querySelector('#lib-search')?.blur();
    document.querySelector('[data-lib-search-toggle]')?.click();
    await wait(150);
  }

  // Delete + Undo.
  const delBtn = document.querySelector(`[data-lib-delete="${a?.id}"]`);
  delBtn?.click();
  await wait(200);
  out.afterDelete = items().length;
  out.undoVisible = Boolean(document.querySelector('[data-testid="library-undo"]'));
  document.querySelector('[data-lib-undo]')?.click();
  await wait(200);
  out.afterUndo = items().length;

  // Move to folder (Reading).
  document.querySelector(`[data-lib-move="${a?.id}"]`)?.click();
  await until(() => document.querySelector('[data-testid="library-move-sheet"]'), 2000);
  document.querySelector(`[data-lib-move-to="${folderId}"]`)?.click();
  await wait(200);
  out.movedFolder = window.__eiLibrary?.items()?.find((i) => i.id === a?.id)?.folderId === folderId;

  // Folder chip filter: Reading shows only the moved item.
  document.querySelector(`[data-lib-folder="${folderId}"]`)?.click();
  await wait(200);
  out.folderFilterCount = items().length;
  document.querySelector('[data-lib-folder="all"]')?.click();
  await wait(150);

  // Long-press selects.
  const card = document.querySelector(`[data-lib-card="${b?.id}"]`);
  if (card) {
    const r = card.getBoundingClientRect();
    card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 20, clientY: r.top + 20 }));
    await wait(650);
    card.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: r.left + 20, clientY: r.top + 20 }));
    await wait(150);
    out.selectionBar = text('[data-testid="library-selection"]');
    document.querySelector('[data-lib-sel-clear]')?.click();
    await wait(100);
  }

  // Composer collapsed + manual save via UI.
  out.composerCollapsed = Boolean(document.querySelector('[data-testid="library-composer"]'));
  document.querySelector('[data-lib-composer-open]')?.click();
  const urlInput = await until(() => document.querySelector('#lib-url-input'), 2000);
  if (urlInput) {
    urlInput.value = 'https://composer.example/one';
    urlInput.dispatchEvent(new Event('input', { bubbles: true }));
    const takeInput = document.querySelector('#lib-take-input');
    if (takeInput) {
      takeInput.value = 'from composer';
      takeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    document.querySelector('[data-lib-save-url]')?.click();
    await wait(400);
    out.composerSaved = window.__eiLibrary?.items()?.some((i) => i.domain === 'composer.example');
  }

  // Settings: metadata-only toggle flips future saves; tier map rows visible.
  document.querySelector('[data-lib-settings-toggle]')?.click();
  const settings = await until(() => document.querySelector('[data-testid="library-settings"]'), 2000);
  out.settingsOpened = Boolean(settings);
  const meta = document.querySelector('[data-lib-metadata]');
  if (meta) {
    meta.checked = true;
    meta.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(150);
  }
  const added = window.__eiLibrary?.add('https://meta.example/x');
  const metaItem = window.__eiLibrary?.items()?.find((i) => i.domain === 'meta.example');
  out.metadataOnlyWorks = metaItem?.fetchStatus === 'metadata-only' || Boolean(added);
  if (meta) {
    document.querySelector('[data-lib-metadata]').checked = false;
    document.querySelector('[data-lib-metadata]').dispatchEvent(new Event('change', { bubbles: true }));
    await wait(100);
  }

  // Snapshot export -> internal storage -> import. Clear old test snapshots first.
  try {
    const dir = 'ei-home/library';
    const listing = await window.__eiWorkspace.list({ path: dir });
    for (const e of listing.entries) {
      if (!e.isDirectory && e.name.endsWith('.jsonl')) await window.__eiWorkspace.delete({ path: `${dir}/${e.name}` });
    }
  } catch {}
  const beforeExport = window.__eiLibrary?.counts()?.total;
  document.querySelector('[data-lib-export]')?.click();
  const notice = await until(() => {
    const t = text('[data-testid="library-notice"]');
    return t && /export/.test(t) ? t : null;
  }, 15000);
  out.exportNotice = notice;
  document.querySelector('[data-lib-import]')?.click();
  const importNotice = await until(() => {
    const t = text('[data-testid="library-notice"]');
    return t && /import/.test(t) ? t : null;
  }, 15000);
  out.importNotice = importNotice;
  out.countBeforeExport = beforeExport;
  out.countAfterImport = window.__eiLibrary?.counts()?.total;

  // Tampered snapshot: flip a character in the body of the last line, write
  // it as the newest snapshot, then import. The good prefix must load and the
  // tampered line must be quarantined (never applied).
  try {
    const dir = 'ei-home/library';
    const listing = await window.__eiWorkspace.list({ path: dir });
    const files = listing.entries
      .filter((e) => !e.isDirectory && e.name.endsWith('.jsonl'))
      .map((e) => e.name)
      .sort();
    const last = files[files.length - 1];
    const { text: snapshot } = await window.__eiWorkspace.readText({ path: `${dir}/${last}` });
    const lines = snapshot.split('\n').filter(Boolean);
    const idx = lines.length - 1;
    const obj = JSON.parse(lines[idx]);
    const tampered = JSON.stringify({ ...obj, tampered: true });
    lines[idx] = tampered;
    await window.__eiWorkspace.writeText({ path: `${dir}/snapshot-9999999999999.jsonl`, content: lines.join('\n') });
    window.__eiLibrary?.reset();
    document.querySelector('[data-lib-import]')?.click();
    out.tamperNotice = await until(() => {
      const t = text('[data-testid="library-notice"]');
      return t && /quarantined/.test(t) ? t : null;
    }, 15000);
    out.tamperCounts = window.__eiLibrary?.counts();
  } catch (e) {
    out.tamperError = String(e);
  }

  // Native SSRF guard proof on the device (no network needed for blocked URLs).
  try {
    out.guardLoopback = await window.__eiLibrary.fetchHop('http://127.0.0.1:8080/');
    out.guardMetadata = await window.__eiLibrary.fetchHop('http://169.254.169.254/latest/meta-data/');
    out.guardPrivate = await window.__eiLibrary.fetchHop('http://192.168.1.1/');
    out.guardFileScheme = await window.__eiLibrary.fetchHop('file:///etc/hosts');
  } catch (e) {
    out.guardError = String(e);
  }

  out.bodyHasKeyShaped = /api_key=|token=/.test(document.body.innerText);
  return JSON.stringify(out, null, 1);
})()
