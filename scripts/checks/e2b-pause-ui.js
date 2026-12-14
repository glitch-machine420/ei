(async () => {
  // Drives the real Files UI: copy a 2 MiB file through the destination sheet
  // while the root is unreachable, and read what the screen says.
  const ws = window.__eiWorkspace;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};

  await ws.delete({ path: 'e2b-ui-dst' }).catch(() => {});
  await ws.mkdir({ path: 'e2b-ui-dst' });
  await ws.writeText({ path: 'e2b-ui-src.bin', content: 'w'.repeat(2 * 1024 * 1024) });

  location.hash = '#/files';
  await wait(1400);
  const ack = document.querySelector('[data-action="ack-root"]');
  if (ack) {
    ack.click();
    await wait(1800);
  }

  const row = [...document.querySelectorAll('[data-copy]')].find(
    (b) => b.dataset.copy === 'e2b-ui-src.bin',
  );
  out.rowFound = Boolean(row);
  if (!row) return JSON.stringify(out, null, 1);
  row.click();
  await wait(800);
  out.destSheet = Boolean(document.querySelector('[data-testid="dest-sheet"]'));
  const here = document.querySelector('[data-action="dest-here"]');
  out.hereButton = Boolean(here);

  await ws.debugSimulateUnavailable({ seconds: 22 });
  here.click();
  await wait(3000);
  out.pausedText = document.body.innerText.includes('External drive disconnected. Operation paused.');
  out.transferState = document.querySelector('[data-testid="transfer-state"]')?.innerText ?? null;
  out.percentWhilePaused = document.querySelector('[data-testid="transfer-percent"]')?.getAttribute('aria-valuenow') ?? null;
  out.cancelVisible = Boolean(document.querySelector('[data-action="cancel-copy"]'));

  await wait(24000);
  out.summary = document.querySelector('[data-testid="transfer-summary"]')?.innerText ?? null;
  out.pausedTextGone = !document.body.innerText.includes('External drive disconnected. Operation paused.');
  out.destNames = (await ws.list({ path: 'e2b-ui-dst' })).entries.map((e) => e.name);

  await ws.debugSimulateUnavailable({ seconds: 0 });
  await ws.delete({ path: 'e2b-ui-dst/e2b-ui-src.bin' }).catch(() => {});
  await ws.delete({ path: 'e2b-ui-src.bin' }).catch(() => {});
  await ws.delete({ path: 'e2b-ui-dst' }).catch(() => {});
  return JSON.stringify(out, null, 1);
})()
