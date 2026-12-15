(async () => {
  // Drives the real Files UI: copy a 2 MiB file through the destination sheet
  // while the root is unreachable, and read what the screen says.
  const ws = window.__eiWorkspace;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 12000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(150);
    }
    return null;
  };
  const out = {};

  await ws.delete({ path: 'e2b-ui-dst' }).catch(() => {});
  await ws.mkdir({ path: 'e2b-ui-dst' });
  await ws.writeText({ path: 'e2b-ui-src.bin', content: 'w'.repeat(2 * 1024 * 1024) });

  // Force a fresh mount of the Files screen even when it is already showing.
  location.hash = '#/home';
  await wait(350);
  location.hash = '#/files';
  // Wait until the Files screen has rendered the row we need.
  let row = await until(() =>
    [...document.querySelectorAll('[data-copy]')].find((b) => b.dataset.copy === 'e2b-ui-src.bin'),
  );
  if (!row) {
    // Same-tab re-entry does not re-mount, so ask the screen to refresh.
    document.querySelector('[data-action="refresh"]')?.click();
    row = await until(() =>
      [...document.querySelectorAll('[data-copy]')].find((b) => b.dataset.copy === 'e2b-ui-src.bin'),
    );
  }
  if (!row) {
    const ack = document.querySelector('[data-action="ack-root"]');
    out.blockedByWarning = Boolean(ack);
    if (ack) {
      ack.click();
      await wait(2000);
    }
  }
  const finalRow = row ?? (await until(() =>
    [...document.querySelectorAll('[data-copy]')].find((b) => b.dataset.copy === 'e2b-ui-src.bin'),
  ));
  out.rowFound = Boolean(finalRow);
  if (!finalRow) {
    out.domText = document.body.innerText.replace(/\s+/g, ' ').slice(0, 300);
    return JSON.stringify(out, null, 1);
  }

  finalRow.click();
  const here0 = await until(() => document.querySelector('[data-action="dest-here"]'), 6000);
  out.destSheet = Boolean(here0);
  if (!here0) return JSON.stringify(out, null, 1);

  // Walk into the destination folder rather than copying into the source's own
  // folder, which the UI must refuse.
  const destDir = [...document.querySelectorAll('[data-dest-dir]')].find(
    (b) => b.dataset.destDir === 'e2b-ui-dst',
  );
  out.destFolderVisible = Boolean(destDir);
  if (destDir) {
    destDir.click();
    await wait(900);
  }
  const here = document.querySelector('[data-action="dest-here"]');
  if (!here) return JSON.stringify(out, null, 1);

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
