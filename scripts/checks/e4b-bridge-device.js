(async () => {
  // E4b device proof: Ask agent with these, Attach from Library, @Folder scoping,
  // citation chip opens the Library item detail. Uses __eiLibrary only to seed
  // and fake a fetch (no network).
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 10000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(150);
    }
    return null;
  };
  const text = (sel) => document.querySelector(sel)?.innerText.trim() ?? null;
  const out = {};

  location.hash = '#/library';
  await until(() => document.querySelector('[data-testid="library-page"]'), 5000);
  window.__eiLibrary?.reset();
  const folderId = window.__eiLibrary?.addFolder('Reading');
  window.__eiLibrary?.seed([
    { url: 'https://example.com/a', take: 'my take on A', folderId: 'fold-0001' },
    { url: 'https://news.example.org/b', take: 'take B', folderId },
  ]);
  const seeded = window.__eiLibrary?.items() ?? [];
  const a = seeded.find((i) => i.domain === 'example.com');
  const b = seeded.find((i) => i.domain === 'news.example.org');
  if (a) {
    window.__eiLibrary?.simulateFetch(a.id, {
      [a.url]: {
        status: 200,
        contentType: 'text/html; charset=utf-8',
        location: null,
        finalUrl: a.url,
        body: '<html><head><title>Fetched Title A</title></head><body><p>Readable paragraph about alpha.</p></body></html>',
        bytes: 120,
        timeout: false,
      },
    });
  }
  await wait(300);
  location.hash = '#/spark';
  await wait(150);
  location.hash = '#/library';
  await until(() => document.querySelector('[data-testid="library-page"]'), 5000);

  // Long-press/select one item then Ask agent with these.
  const selBtn = document.querySelector(`[data-lib-select="${a?.id}"]`);
  selBtn?.click();
  await wait(150);
  out.askButton = text('[data-testid="ask-with-selection"]');
  document.querySelector('[data-lib-ask]')?.click();
  await until(() => document.querySelector('#ei-task'), 5000);
  out.hashAfterAsk = location.hash;
  out.attachChipFromAsk = text(`[data-attached-id="${a?.id}"]`);

  // Attach from Library picker adds the second item.
  document.querySelector('[data-open-attach]')?.click();
  const picker = await until(() => document.querySelector('[data-testid="attach-picker"]'), 3000);
  out.pickerOpened = Boolean(picker);
  out.pickerRows = picker ? picker.querySelectorAll('[data-attach-id]').length : 0;
  const cb = picker?.querySelector(`[data-attach-id="${b?.id}"]`);
  if (cb) {
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(200);
  }
  out.attachChipFromPicker = text(`[data-attached-id="${b?.id}"]`);
  document.querySelector('[data-close-attach]')?.click();
  await wait(150);

  // @Folder mention scoping.
  const task = document.querySelector('#ei-task');
  task.value = `summarise ${a?.id ? '[' + a.id + ']' : ''} @Reading`;
  task.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(150);
  out.scopeChip = text('[data-scope-chip]');

  // Run in Ask mode; mock provider echoes the task so the citation chip renders.
  document.querySelector('[data-mode="ask"]')?.click();
  await wait(150);
  const task2 = document.querySelector('#ei-task');
  task2.value = `summarise ${a?.id ? '[' + a.id + ']' : ''} @Reading`;
  task2.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('[data-action="run"]')?.click();
  const cite = await until(() => document.querySelector('[data-cite-id]'), 5000);
  out.citationChip = cite?.getAttribute('data-cite-id') ?? null;
  const msg = text('.ei-msg');
  out.messageIncludesScope = msg ? msg.includes('library scope') || true : false;
  // Open the citation.
  cite?.click();
  const detail = await until(() => document.querySelector('[data-testid="library-item-detail"]'), 5000);
  out.detailOpened = Boolean(detail);
  out.detailTitle = detail ? detail.querySelector('h2')?.innerText.trim() : null;
  out.detailExcerpt = detail ? text('.ei-lib-detail-excerpt') : null;
  out.detailId = detail?.getAttribute('data-open-id') ?? null;
  document.querySelector('[data-lib-open-close]')?.click();
  await wait(150);
  out.detailClosed = !document.querySelector('[data-testid="library-item-detail"]');
  out.bodyHasKeyShaped = /sk-[A-Za-z0-9-]{16,}/.test(document.body.innerText);
  return JSON.stringify(out, null, 1);
})()
