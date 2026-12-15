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

/** Persisted theme choice (default obsidian, no attribute). Two further
 * slots are planned swatches in Settings and carry no theme id. */
const THEME_KEY = 'ei-theme';
export const THEME_IDS = ['obsidian', 'manuscript', 'juniper'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export function currentTheme(): ThemeId {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return (THEME_IDS as readonly string[]).includes(t ?? '') ? (t as ThemeId) : 'obsidian';
  } catch {
    return 'obsidian';
  }
}

export function applyTheme(id: ThemeId): void {
  const root = document.documentElement;
  if (id === 'obsidian') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', id);
}

export function setTheme(id: ThemeId): void {
  try {
    if (id === 'obsidian') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, id);
  } catch {
    /* storage unavailable: still apply for this session */
  }
  applyTheme(id);
}
