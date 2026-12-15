(async () => {
  // G3 seeded capture (dest sheet reopen): cancel, then reopen identically.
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
  document.querySelector('[data-action="dest-cancel"]')?.click();
  await wait(700);
  document.querySelector('[data-copy]')?.click();
  const sheet = await until(() => document.querySelector('[data-testid="dest-sheet"]'));
  await wait(900);
  document.activeElement?.blur();
  return JSON.stringify({ destOpen: Boolean(sheet) });
})()
