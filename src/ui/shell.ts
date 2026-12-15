import { esc } from '../core/escape';

export type TabId = 'files' | 'spark' | 'library' | 'build';

export const TABS: { id: TabId; label: string }[] = [
  { id: 'files', label: 'files' },
  { id: 'spark', label: 'spark' },
  { id: 'library', label: 'library' },
  { id: 'build', label: 'build' },
];

const ICONS: Record<TabId, string> = {
  files: '<path d="M4 7.5h6l1.5 2H20V19H4z"/>',
  spark: '<path d="M12 3.5v4"/><path d="M9.5 7.5h5l1 4h-7z"/><path d="M8 16.5h8"/><path d="M12 11.5v5"/>',
  library:
    '<path d="M5 5.5h4v13H5z"/><path d="M11 5.5h3.5v13H11z"/><path d="m16.4 6.4 3 12.4"/>',
  build: '<path d="M4 19.5 10 13"/><path d="M13.5 4.5l6 6"/><path d="m4.5 10 9.5 9.5"/><path d="M12 12 19.5 4.5"/>',
};

/** Brand wordmark (BUILD_PROMPT §1): serif italic "e"i, pink quote marks. */
export function wordmarkText(cls = 'ei-wordmark-text'): string {
  return `<span class="${cls}" role="img" aria-label="&quot;e&quot;i"><b>"</b>e<b>"</b>i</span>`;
}

function dockItem(tab: TabId, label: string, active: TabId): string {
  const cls = [
    'ei-dock-item',
    tab === active ? 'is-active' : '',
    tab === 'spark' ? 'is-spark' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<button class="${cls}" data-tab="${tab}" aria-label="${label}" aria-current="${tab === active ? 'page' : 'false'}">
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
    <div class="ei-header-row">
      ${wordmarkText()}
      <span class="ei-header-title">${esc(title)}</span>
      <span class="ei-header-spacer"></span>
      <button class="ei-icon-btn ei-header-memory" data-open-brain="1" aria-label="memory" data-testid="open-brain">memory ·</button>
      <button class="ei-icon-btn" data-open-settings="1" aria-label="settings" data-testid="open-settings">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3.5v3M12 17.5v3M4.5 12h3M16.5 12h3M6.7 6.7l2.1 2.1M15.2 15.2l2.1 2.1M17.3 6.7l-2.1 2.1M8.8 15.2l-2.1 2.1"/></svg>
      </button>
    </div>
    <div class="ei-header-sub">
      <button class="ei-chip" id="ei-model-chip" data-testid="model-chip" title="the model that will run"><span class="ei-model-dot" aria-hidden="true"></span><span class="ei-model-name"></span></button>
      <span class="ei-chip is-ok" id="ei-providers-chip" data-testid="providers-chip" title="providers" hidden>providers: none</span>
    </div>
  </header>`;
}

const PLACEHOLDERS: Record<'build', { title: string; body: string; phase: string }> = {
  build: {
    title: 'Build is arriving',
    body: 'Soon you will ask "e"i to build small things with you: a live preview, an honest error view, and every change still passing through your approval. Nothing about this tab is faked.',
    phase: 'coming next',
  },
};

export function renderScreen(tab: TabId): string {
  if (tab === 'spark') return '<div id="ei-spark"></div>';
  if (tab === 'files') return '<div id="ei-files"></div>';
  if (tab === 'library') return '<div id="ei-library"></div>';
  const p = PLACEHOLDERS[tab];
  return `<section class="ei-empty" data-testid="build-soon">
    ${wordmarkText()}
    <h1>${esc(p.title)}</h1>
    <p>${esc(p.body)}</p>
    <div class="ei-chip">${esc(p.phase)}</div>
    <span class="ei-tag is-planned">planned — not in the current build</span>
  </section>`;
}
