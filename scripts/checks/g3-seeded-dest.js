(async () => {
  // G3 seeded capture (files dest sheet): open dest picker from first file.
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
  location.hash = '#/files';
  await until(() => document.querySelector('[data-copy]'));
  document.querySelector('[data-copy]')?.click();
  const sheet = await until(() => document.querySelector('[data-testid="dest-sheet"]'));
  await wait(900);
  document.activeElement?.blur();
  return JSON.stringify({ destOpen: Boolean(sheet) });
})()
