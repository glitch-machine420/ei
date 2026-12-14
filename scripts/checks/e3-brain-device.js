(async () => {
  // Settings → Brain, driven through the DOM only, plus the debug seam that
  // creates two records the way an owner confirmation would.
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
  const out = {};

  document.querySelector('[data-open-settings]')?.click();
  const sheet = await until(() => document.querySelector('[data-testid="settings"]'), 5000);
  out.settingsOpened = Boolean(sheet);
  if (!sheet) return JSON.stringify(out, null, 1);

  document.querySelector('[data-view="brain"]')?.click();
  await wait(300);
  out.brainOpened = Boolean(document.querySelector('[data-testid="brain-counts"]'));
  out.consentBefore = text('[data-testid="brain-consent"]');

  // Start from a clean store so the counts in this proof mean what they say.
  window.__eiBrain?.reset();
  document.querySelector('[data-brain-refresh]')?.click();
  await wait(200);

  // Recording must be granted before anything can be stored. The toggle reflects
  // what is stored, so only click it when it is off.
  if (/recording: granted/.test(out.consentBefore ?? '')) {
    out.consentWasAlreadyOn = true;
  } else {
    document.querySelector('[data-brain-consent]')?.click();
    await wait(200);
  }
  out.consentAfter = text('[data-testid="brain-consent"]');

  const seeded = window.__eiBrain?.seedDemo();
  out.seed = seeded;
  document.querySelector('[data-brain-refresh]')?.click();
  await wait(300);

  out.counts = text('[data-testid="brain-counts"]');
  out.dna = text('[data-testid="brain-dna"]');
  out.rows = [...document.querySelectorAll('[data-brain-row]')].map((li) => li.getAttribute('data-brain-row'));

  // Record view shows provenance, never a key.
  const firstRow = document.querySelector('[data-brain-record]');
  firstRow?.click();
  await wait(300);
  out.recordText = text('[data-testid="brain-text"]');
  out.provenance = text('[data-testid="brain-provenance"]');
  document.querySelector('[data-brain-back]')?.click();
  await wait(200);

  // Snapshot export through the scoped file layer.
  out.noticeBeforeExport = text('[data-testid="brain-notice"]');
  document.querySelector('[data-brain-export]')?.click();
  const exportNotice = await until(() => {
    const t = text('[data-testid="brain-notice"]');
    return t && t !== out.noticeBeforeExport && /export/.test(t) ? t : null;
  }, 15000);
  out.exportNotice = exportNotice;

  // Import the newest snapshot back.
  document.querySelector('[data-brain-import]')?.click();
  const importNotice = await until(() => {
    const t = text('[data-testid="brain-notice"]');
    return t && /import/.test(t) ? t : null;
  }, 15000);
  out.importNotice = importNotice;
  out.countsAfterImport = text('[data-testid="brain-counts"]');

  // Delete one record through the confirmation, then check the cascade count.
  document.querySelector('[data-brain-record]')?.click();
  await wait(250);
  document.querySelector('[data-brain-delete]')?.click();
  await wait(250);
  document.querySelector('[data-brain-confirm-delete]')?.click();
  await wait(400);
  out.deleteNotice = text('[data-testid="brain-notice"]');
  out.countsAfterDelete = text('[data-testid="brain-counts"]');

  out.bodyHasKeyShapedText = /sk-[A-Za-z0-9-]{16,}/.test(document.body.innerText);
  out.bodyHasCanary = document.body.innerText.includes('sk-ei-CANARY-0000');
  return JSON.stringify(out, null, 1);
})()
