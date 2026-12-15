(async () => {
  // G3 seeded capture (reopen): close detail, reopen via citation, settle.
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
  document.querySelector('[data-lib-open-close]')?.click();
  await wait(600);
  location.hash = '#/spark';
  await wait(1200);
  document.querySelector('[data-cite-id="lib-0001"]')?.click();
  const det = await until(() => document.querySelector('[data-testid="library-item-detail"]'));
  await wait(3500);
  document.activeElement?.blur();
  return JSON.stringify({ detailOpen: Boolean(det) });
})()
