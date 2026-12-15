(async () => {
  // G4 files interactions: dest backdrop ignored, Escape/back cancel;
  // preview + trash inline sheets close on Escape.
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
  const destOpen = () => Boolean(document.querySelector('[data-testid="dest-sheet"]'));
  const previewOpen = () => Boolean(document.querySelector('[data-testid="file-preview"]'));
  const trashOpen = () => Boolean(document.querySelector('[data-testid="trash-view"]'));
  const escKey = () =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

  location.hash = '#/files';
  await until(() => document.querySelector('[data-copy]'));

  // Dest sheet: backdrop ignored.
  document.querySelector('[data-copy]')?.click();
  out.destOpened = Boolean(await until(() => destOpen()));
  document.querySelector('.ei-sheet-wrap')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await wait(600);
  out.destBackdropIgnored = destOpen();
  out.destScrollLocked = document.body.style.overflow === 'hidden';

  // Escape cancels dest.
  escKey();
  await wait(600);
  out.destEscapeCancels = !destOpen();

  // Back cancels dest.
  document.querySelector('[data-copy]')?.click();
  await until(() => destOpen());
  history.back();
  await wait(700);
  out.destBackCancels = !destOpen();

  // Preview: open first file, Escape closes preview.
  document.querySelector('[data-file]')?.click();
  out.previewOpened = Boolean(await until(() => previewOpen()));
  escKey();
  await wait(600);
  out.previewEscapeCloses = !previewOpen();

  // Trash: open, Escape closes.
  document.querySelector('[data-action="toggle-trash"]')?.click();
  out.trashOpened = Boolean(await until(() => trashOpen()));
  escKey();
  await wait(600);
  out.trashEscapeCloses = !trashOpen();
  out.scrollUnlockedEnd = document.body.style.overflow !== 'hidden';
  return JSON.stringify(out, null, 1);
})()
