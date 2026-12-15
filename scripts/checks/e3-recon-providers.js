(async () => {
  // Read-only recon: is a real provider configured? Reports names, kinds, the
  // last four characters the store already displays, and the status verdicts.
  // There is no bridge method that returns a key, and this script does not ask.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(150);
    }
    return null;
  };
  const out = { providers: [], headerChip: null, providersChip: null };
  document.querySelector('[data-open-settings]')?.click();
  const sheet = await until(() => document.querySelector('[data-testid="settings"]'), 5000);
  out.settingsOpened = Boolean(sheet);
  if (!sheet) return JSON.stringify(out, null, 1);
  for (const row of document.querySelectorAll('[data-testid="provider-list"] [data-open]')) {
    out.providers.push({
      name: row.querySelector('.ei-provider-name')?.innerText.trim() ?? null,
      meta: row.querySelector('.ei-provider-meta')?.innerText.trim() ?? null,
      state: row.querySelector('.ei-chip.is-ok')?.innerText.trim() ?? 'inactive',
    });
  }
  out.headerChip = document.getElementById('ei-model-chip')?.innerText.trim() ?? null;
  out.providersChip = document.getElementById('ei-providers-chip')?.innerText.trim() ?? null;
  out.bodyHasKeyShapedText = /sk-[A-Za-z0-9-]{16,}/.test(document.body.innerText);
  document.querySelector('[data-close]')?.click();
  await wait(300);
  return JSON.stringify(out, null, 1);
})()
