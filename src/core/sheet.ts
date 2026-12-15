/**
 * Sheet primitive (G4): one behaviour contract for every modal surface —
 * settings sheet, library share sheet, files sheets.
 *
 * Owns: backdrop-click dismissal (suppressible per sheet), Escape-to-close,
 * history-backed hardware back (pushes a state on open; popstate closes and
 * consumes it), focus trap while open with focus restored to the opener on
 * close, and body scroll-lock while open. Auto-dismiss timers stay with
 * callers. Markup/classes stay with callers — this module never renders.
 *
 * Destructive confirms: backdrop dismissal is suppressed by callers via
 * `dismissOnBackdrop: false`, but Escape/back still close (closing never
 * confirms anything; it cancels to the safe state).
 */

export type SheetCloseReason = 'backdrop' | 'escape' | 'back' | 'api';

export interface SheetOptions {
  /** Backdrop element: clicks landing exactly on it may dismiss. */
  host: HTMLElement;
  /** Logical identity; re-opening with the same key rebinds without a new history push. */
  key?: string;
  /** Whether a backdrop click may dismiss (checked at click time). */
  dismissOnBackdrop?: boolean | (() => boolean);
  /** Trap Tab focus inside the host while open. Default true. */
  trapFocus?: boolean;
  /**
   * Initial focus landing: 'host' (default, no visible ring — sheets) or
   * 'first' (first focusable — settings, whose pixel baseline includes it).
   */
  focusInitial?: 'host' | 'first';
  onClose?: (reason: SheetCloseReason) => void;
}

interface OpenSheet {
  host: HTMLElement;
  key: string;
  dismissOnBackdrop: boolean | (() => boolean);
  trapFocus: boolean;
  focusInitial: 'host' | 'first';
  onClose?: (reason: SheetCloseReason) => void;
  opener: Element | null;
  prevOverflow: string;
  suppressNextPop: boolean;
}

let open: OpenSheet | null = null;

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function focusables(host: HTMLElement): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

function focusFirst(host: HTMLElement, mode: 'host' | 'first'): void {
  if (mode === 'first') {
    const list = focusables(host);
    if (list[0]) {
      list[0].focus({ preventScroll: true });
      return;
    }
  }
  // Focus the sheet container itself (tabindex=-1): no visible focus ring
  // (pixels must not move, G4), and Tab from here lands on the first
  // focusable, after which the trap cycles normally.
  if (!host.hasAttribute('tabindex')) host.tabIndex = -1;
  host.focus({ preventScroll: true });
}

function onKeydown(e: KeyboardEvent): void {
  if (!open) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeSheet('escape');
    return;
  }
  if (e.key === 'Tab' && open.trapFocus) {
    const list = focusables(open.host);
    if (!list.length) {
      e.preventDefault();
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !open.host.contains(active))) {
      e.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!e.shiftKey && (active === last || !open.host.contains(active))) {
      e.preventDefault();
      first.focus({ preventScroll: true });
    }
  }
}

function onPopstate(): void {
  if (!open) return;
  if (open.suppressNextPop) {
    open.suppressNextPop = false;
    return;
  }
  // Our pushed state was popped by hardware back: close and consume it
  // (do not navigate further — the entry is already gone from the stack).
  closeSheet('back', /*fromPopstate*/ true);
}

function onHostClick(e: MouseEvent): void {
  if (!open) return;
  if (e.target !== open.host) return;
  const allowed =
    typeof open.dismissOnBackdrop === 'function'
      ? open.dismissOnBackdrop()
      : open.dismissOnBackdrop;
  if (allowed) closeSheet('backdrop');
}

function detach(cur: OpenSheet): void {
  cur.host.removeEventListener('click', onHostClick);
  document.removeEventListener('keydown', onKeydown, true);
  window.removeEventListener('popstate', onPopstate);
  document.body.style.overflow = cur.prevOverflow;
}

/**
 * Opens (or rebinds) the sheet. Rebinding with the same key swaps the host
 * element (callers that re-render innerHTML) without pushing another
 * history state or stealing focus again.
 */
export function openSheet(opts: SheetOptions): void {
  const key = opts.key ?? 'sheet';
  if (open && open.key === key) {
    open.host.removeEventListener('click', onHostClick);
    open.host = opts.host;
    open.dismissOnBackdrop = opts.dismissOnBackdrop ?? true;
    open.trapFocus = opts.trapFocus ?? true;
    open.focusInitial = opts.focusInitial ?? 'host';
    if (opts.onClose) open.onClose = opts.onClose;
    open.host.addEventListener('click', onHostClick);
    return;
  }
  if (open) closeSheet('api');

  open = {
    host: opts.host,
    key,
    dismissOnBackdrop: opts.dismissOnBackdrop ?? true,
    trapFocus: opts.trapFocus ?? true,
    focusInitial: opts.focusInitial ?? 'host',
    onClose: opts.onClose,
    opener: document.activeElement,
    prevOverflow: document.body.style.overflow,
    suppressNextPop: false,
  };
  opts.host.addEventListener('click', onHostClick);
  document.addEventListener('keydown', onKeydown, true);
  window.addEventListener('popstate', onPopstate);
  document.body.style.overflow = 'hidden';
  try {
    window.history.pushState({ __eiSheet: key }, '', window.location.href);
  } catch {
    /* history unavailable: back handling degrades to no-op */
  }
  focusFirst(opts.host, open.focusInitial);
}

export function sheetOpen(): boolean {
  return open !== null;
}

export function closeSheet(reason: SheetCloseReason = 'api', fromPopstate = false): void {
  if (!open) return;
  const cur = open;
  open = null;
  detach(cur);
  if (!fromPopstate) {
    // Pop our history entry so a later back press behaves as if the sheet
    // never existed. Swallow ONLY the popstate carrying our tag, so a fast
    // second back press is never eaten.
    const swallow = (e: PopStateEvent) => {
      const st = e.state as { __eiSheet?: string } | null;
      if (st && st.__eiSheet === cur.key) {
        window.removeEventListener('popstate', swallow);
      }
    };
    window.addEventListener('popstate', swallow);
    try {
      window.history.back();
    } catch {
      window.removeEventListener('popstate', swallow);
    }
  }
  cur.onClose?.(reason);
  const opener = cur.opener as HTMLElement | null;
  if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
    opener.focus({ preventScroll: true });
  }
}

/**
 * Rebind-or-close helper for render-driven sheets: pass options to (re)bind
 * the current sheet, or null to close it if it is the active key.
 */
export function syncSheet(key: string, opts: SheetOptions | null): void {
  if (opts) {
    openSheet({ ...opts, key });
  } else if (open && open.key === key) {
    closeSheet('api');
  }
}
