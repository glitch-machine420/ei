(async () => {
  // G4 settings interaction proof (twin device): backdrop / Escape / back /
  // focus trap+restore / scroll-lock / destructive-confirm backdrop guard.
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
  const wrap = () => document.getElementById('ei-settings');
  const isOpen = () => wrap()?.classList.contains('is-open');
  const gear = () => document.querySelector('[data-open-settings]');

  // Open via gear (records opener for focus restore).
  gear()?.focus();
  gear()?.click();
  out.opened = await until(() => isOpen());
  out.scrollLockedOnOpen = document.body.style.overflow === 'hidden';

  // Focus trap: Tab from last focusable wraps to first inside sheet.
  const focusables = [...wrap().querySelectorAll('button:not([disabled]), input:not([disabled])')];
  focusables[focusables.length - 1]?.focus();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
  out.focusTrapped = wrap().contains(document.activeElement);

  // Backdrop click closes.
  wrap().dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await wait(900);
  out.backdropCloses = !isOpen();
  out.scrollLockedOff = document.body.style.overflow !== 'hidden';
  out.focusRestored = document.activeElement === gear();

  // Escape closes.
  gear()?.click();
  await until(() => isOpen());
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await wait(400);
  out.escapeCloses = !isOpen();

  // Hardware back (history.back) closes once, consuming our entry.
  gear()?.click();
  await until(() => isOpen());
  const hashBefore = location.hash;
  history.back();
  await wait(600);
  out.backCloses = !isOpen();
  out.hashUnchangedByBack = location.hash === hashBefore;

  // Destructive confirm: backdrop must NOT dismiss; Escape must cancel.
  gear()?.click();
  await until(() => isOpen());
  wrap().querySelector('[data-open]')?.click();
  await wait(700);
  const delBtn = wrap().querySelector('[data-delete]');
  if (delBtn) {
    delBtn.click();
    await wait(700);
    const confirmVisible = Boolean(wrap().querySelector('[data-confirm-delete]'));
    wrap().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await wait(500);
    out.destructiveBackdropIgnored = Boolean(confirmVisible && isOpen());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await wait(600);
    out.destructiveEscapeCancels = !isOpen();
  } else {
    out.destructiveBackdropIgnored = 'no-delete-button-found';
    out.destructiveEscapeCancels = null;
  }
  return JSON.stringify(out, null, 1);
})()
