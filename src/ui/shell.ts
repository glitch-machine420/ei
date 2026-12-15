import { wordmarkSvg } from '../identity/wordmark';
import { stampLine } from '../stamp';
import { esc } from '../core/escape';

export type TabId = 'home' | 'files' | 'spark' | 'library' | 'build';

export const TABS: { id: TabId; label: string }[] = [
  { id: 'home', label: 'home' },
  { id: 'files', label: 'files' },
  { id: 'spark', label: 'spark' },
  { id: 'library', label: 'library' },
  { id: 'build', label: 'build' },
];

const ICONS: Record<TabId, string> = {
  home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10v9.5h11V10"/>',
  files: '<path d="M4 7.5h6l1.5 2H20V19H4z"/>',
  spark: '<path d="M12 3.5v4"/><path d="M9.5 7.5h5l1 4h-7z"/><path d="M8 16.5h8"/><path d="M12 11.5v5"/>',
  library:
    '<path d="M5 5.5h4v13H5z"/><path d="M11 5.5h3.5v13H11z"/><path d="m16.4 6.4 3 12.4"/>',
  build: '<path d="M4 19.5 10 13"/><path d="M13.5 4.5l6 6"/><path d="m4.5 10 9.5 9.5"/><path d="M12 12 19.5 4.5"/>',
};

function dockItem(tab: TabId, label: string, active: TabId): string {
  const cls = [
    'ei-dock-item',
    tab === active ? 'is-active' : '',
    tab === 'spark' ? 'is-spark' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const disabled = tab !== 'home' ? '' : '';
  return `<button class="${cls}" data-tab="${tab}" aria-label="${label}" aria-current="${tab === active ? 'page' : 'false'}" ${disabled}>
    <svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[tab]}</svg>
    <span class="ei-dock-label">${label}</span>
  </button>`;
}

export function renderDock(active: TabId): string {
  return `<nav class="ei-dock" role="tablist" aria-label="primary">${TABS.map((t) =>
    dockItem(t.id, t.label, active),
  ).join('')}</nav>`;
}

export function renderHeader(title: string): string {
  return `<header class="ei-header">
    ${wordmarkSvg()}
    <span class="ei-header-title">${esc(title)}</span>
    <span class="ei-header-spacer"></span>
    <button class="ei-chip" id="ei-model-chip" data-testid="model-chip" title="the model that will run">no model</button>
    <span class="ei-chip is-ok" title="evolution baseline">gen 0</span>
    <button class="ei-icon-btn" data-open-settings="1" aria-label="settings" data-testid="open-settings">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3.5v3M12 17.5v3M4.5 12h3M16.5 12h3M6.7 6.7l2.1 2.1M15.2 15.2l2.1 2.1M17.3 6.7l-2.1 2.1M8.8 15.2l-2.1 2.1"/></svg>
    </button>
  </header>`;
}

const PLACEHOLDERS: Record<Exclude<TabId, 'home' | 'spark' | 'files' | 'library'>, { title: string; body: string; phase: string }> = {
  build: {
    title: 'build',
    body: 'No preview runtime yet. E5 bundles esbuild-wasm and a sandboxed, CSP-locked preview with last-good-render and an error overlay.',
    phase: 'lands in E5 · build & preview',
  },
};

function homeScreen(): string {
  return `<section class="ei-empty">
    ${wordmarkSvg()}
    <h1>evolving intelligence</h1>
    <p>ei is an agent that gets measurably better from your use of it — memory, behaviour and self-tuning, each proven by evidence and reversible.</p>
    <div class="ei-note">
      <b>Library release.</b> This build is E4a: a scoped workspace, safe file copy/move/trash,
      provider keys kept in the Keystore, a brain that records confirmed decisions and failures,
      and a Library with share-sheet intake, native fetch, folders and hash-chained snapshots.
      Memory is recorded but not injected into prompts yet; the Library is not wired to the agent
      until E4b; the build sandbox and evolution engine are still not here. Each tab says
      honestly what it does not do.
    </div>
    <div class="ei-status-row">
      <span class="ei-chip">evolution: baseline</span>
      <span class="ei-chip">memory: off</span>
      <span class="ei-chip">library: local</span>
      <span class="ei-chip" id="ei-providers-chip" data-testid="providers-chip">providers: none</span>
    </div>
    <div class="ei-stamp" aria-label="build stamp">
      <span>build ${stampLine()}</span>
      <span>stamp is generated from git HEAD at build time</span>
    </div>
  </section>`;
}

export function renderScreen(tab: TabId): string {
  if (tab === 'home') return homeScreen();
  if (tab === 'spark') return '<div id="ei-spark"></div>';
  if (tab === 'files') return '<div id="ei-files"></div>';
  if (tab === 'library') return '<div id="ei-library"></div>';
  const p = PLACEHOLDERS[tab];
  return `<section class="ei-empty">
    ${wordmarkSvg()}
    <h1>${esc(p.title)}</h1>
    <p>${esc(p.body)}</p>
    <div class="ei-note"><b>not built yet.</b> ${esc(p.phase)}</div>
  </section>`;
}
