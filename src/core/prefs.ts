/**
 * G7 item 3: instrumentation surfaces (debug chips, twin notes) are visible
 * only when the owner enables Settings → Advanced. Off by default; the flag
 * persists in localStorage and is read on every render.
 */
const KEY = 'ei-advanced';

export function advancedVisible(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setAdvancedVisible(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: stays off */
  }
}
