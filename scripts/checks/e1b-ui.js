(async () => {
  // The real Settings → Providers flow, driven through the DOM only.
  const CANARY = 'sk-ei-CANARY-0000';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(150);
    }
    return null;
  };
  const out = {};

  document.querySelector('[data-open-settings]')?.click();
  const sheet = await until(() => document.querySelector('[data-testid="settings"]'), 5000);
  out.settingsOpened = Boolean(sheet);
  if (!sheet) return JSON.stringify(out, null, 1);

  document.querySelector('[data-view="add"]')?.click();
  await wait(300);
  const kind = document.querySelector('[data-testid="kind-select"]');
  out.kindSelect = Boolean(kind);
  kind.value = 'custom';
  kind.dispatchEvent(new Event('change'));
  await wait(300);

  const base = document.querySelector('#ei-base');
  base.value = 'http://127.0.0.1:8787/ok/v1';
  base.dispatchEvent(new Event('input'));
  const key = document.querySelector('[data-testid="key-input"]');
  key.value = CANARY;
  key.dispatchEvent(new Event('input'));
  document.querySelector('[data-save]').click();

  const result = await until(() => document.querySelector('[data-testid="validate-result"]'), 25000);
  out.validateResult = result ? result.innerText.trim() : null;
  out.keyStatus = document.querySelector('[data-testid="key-status"]')?.innerText.trim() ?? null;
  out.defaultModel = document.querySelector('[data-testid="default-model"]')?.innerText.trim() ?? null;
  out.modelCount = document.querySelectorAll('[data-testid="model-list"] [data-pick]').length;
  out.headerChip = document.getElementById('ei-model-chip')?.innerText.trim() ?? null;
  out.providersChip = document.getElementById('ei-providers-chip')?.innerText.trim() ?? null;
  out.keyFieldOnScreen = Boolean(document.querySelector('[data-testid="key-input"]'));
  out.micVisible = Boolean(document.querySelector('[data-testid="mic"]'));
  out.noMicShown = Boolean(document.querySelector('[data-testid="no-mic"]'));
  out.canaryOnScreen = document.body.innerText.includes(CANARY);

  // Clean up: a fake provider must not be left on the owner's phone.
  document.querySelector('[data-delete]')?.click();
  await wait(400);
  document.querySelector('[data-confirm-delete]')?.click();
  await wait(800);
  out.afterDelete = document.querySelector('[data-testid="provider-list"]') ? 'list' : 'empty';
  out.notice = document.querySelector('[data-testid="settings-notice"]')?.innerText.trim() ?? null;
  out.providersChipAfterDelete =
    document.getElementById('ei-providers-chip')?.innerText.trim() ?? null;
  out.canaryAfterDelete = document.body.innerText.includes(CANARY);
  document.querySelector('[data-close]')?.click();
  await wait(300);
  out.settingsClosed = !document.querySelector('[data-testid="settings"]');
  return JSON.stringify(out, null, 1);
})()
