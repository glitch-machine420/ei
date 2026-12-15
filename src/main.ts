import './styles/tokens.css';
import './styles/themes.css';
import './styles/app.css';
import './styles/agent.css';
import './styles/library.css';
import { renderDock, renderHeader, renderScreen, wordmarkText, type TabId, TABS } from './ui/shell';
import { mountSpark } from './ui/spark';
import { mountFiles } from './ui/files';
import { initLibraryIntake, mountLibrary } from './ui/library';
import { openSettings, updateModelChip, updateProviderChip } from './ui/settings';
import { installProviderDebugHook } from './agent/providers/debug';
import './brain/debug';
import './library/debug';
import { APP } from './core/config';
import { applyTheme, currentTheme } from './core/prefs';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('missing #app');

function currentTab(): TabId {
  const raw = location.hash.replace(/^#\/?/, '');
  const found = TABS.find((t) => t.id === raw);
  return found ? found.id : 'spark';
}

function titleFor(tab: TabId): string {
  return tab;
}

function render(): void {
  const tab = currentTab();
  app!.innerHTML = `<div class="ei-shell">
    ${renderHeader(titleFor(tab))}
    <main class="ei-main" id="ei-main">${renderScreen(tab)}</main>
  </div>
  ${renderDock(tab)}`;
  document.querySelectorAll<HTMLButtonElement>('.ei-dock-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tab;
      if (id) location.hash = `#/${id}`;
    });
  });
  if (tab === 'spark') mountSpark();
  if (tab === 'files') void mountFiles();
  if (tab === 'library') mountLibrary();
  document.querySelectorAll<HTMLButtonElement>('[data-open-settings]').forEach((b) =>
    b.addEventListener('click', () => openSettings()),
  );
  document.getElementById('ei-model-chip')?.addEventListener('click', () => openSettings());
  document.querySelector<HTMLButtonElement>('[data-open-brain]')?.addEventListener('click', () => openSettings('brain'));
  updateModelChip();
  updateProviderChip();
}

function showSplash(): void {
  const splash = document.createElement('div');
  splash.className = 'ei-splash';
  splash.setAttribute('data-testid', 'splash');
  splash.innerHTML = `<div class="ei-splash-inner">
    ${wordmarkText()}
    <div class="ei-splash-tag">${APP.tagline}</div>
  </div>
  <div class="ei-splash-skip">tap to skip</div>`;
  document.body.appendChild(splash);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // BUILD_PROMPT §4: <= 400 ms hold; warm relaunch within 24 h skips the hold.
  const LAST_KEY = 'ei-splash-last';
  let last = 0;
  try {
    last = Number(localStorage.getItem(LAST_KEY) ?? 0) || 0;
    localStorage.setItem(LAST_KEY, String(Date.now()));
  } catch {
    /* storage unavailable: treat as cold */
  }
  const warm = last > 0 && Date.now() - last < 24 * 60 * 60 * 1000;
  const hold = warm ? 0 : reduced ? 250 : 400;
  let gone = false;
  const dismiss = () => {
    if (gone) return;
    gone = true;
    splash.classList.add('is-leaving');
    window.setTimeout(() => splash.remove(), reduced ? 0 : 300);
  };
  splash.addEventListener('pointerdown', dismiss, { once: true });
  window.setTimeout(dismiss, hold);
}

window.addEventListener('hashchange', render);
installProviderDebugHook();
initLibraryIntake();
applyTheme(currentTheme());
showSplash();
render();
