(async () => {
  // G4 library detail interactions: seeded deterministic state, open detail
  // via spark citation, Escape closes, reopen, hardware back closes.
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
  const out = {};
  window.__eiLibrary?.reset();
  window.__eiLibrary?.seed([{ url: 'https://example.com/shared-g4', take: '' }]);
  for (const it of window.__eiLibrary?.items() ?? []) it.addedAt = 1797332130000;
  localStorage.setItem(
    'ei-session-v1',
    JSON.stringify({
      version: 1,
      savedAt: new Date().toISOString(),
      state: {
        id: 'g4cap', task: '', mode: 'ask', phase: 'done', statusLine: 'answered',
        planStatus: 'none',
        messages: [{ role: 'assistant', text: 'see lib-0001 for details' }],
        plan: null, writes: [], planWrites: [], toolResults: [], retrievedIds: [], events: [], dod: [],
      },
    }),
  );
  const detailOpen = () => Boolean(document.querySelector('[data-testid="library-item-detail"]'));
  location.hash = '#/spark';
  await wait(1500);
  document.querySelector('[data-cite-id="lib-0001"]')?.click();
  out.detailOpened = Boolean(await until(() => detailOpen()));
  out.scrollLocked = document.body.style.overflow === 'hidden';

  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await wait(700);
  out.escapeClosesDetail = !detailOpen();
  out.scrollUnlockedAfterEscape = document.body.style.overflow !== 'hidden';

  location.hash = '#/spark';
  await wait(1200);
  document.querySelector('[data-cite-id="lib-0001"]')?.click();
  await until(() => detailOpen());
  history.back();
  await wait(700);
  out.backClosesDetail = !detailOpen();
  return JSON.stringify(out, null, 1);
})()
