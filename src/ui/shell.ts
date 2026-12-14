import { wordmarkSvg } from '../identity/wordmark';
import { stampLine } from '../stamp';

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
    <span class="ei-header-title">${title}</span>
    <span class="ei-header-spacer"></span>
    <span class="ei-chip is-ok" title="evolution baseline">gen 0</span>
  </header>`;
}

const PLACEHOLDERS: Record<Exclude<TabId, 'home'>, { title: string; body: string; phase: string }> = {
  files: {
    title: 'files',
    body: 'The workspace is not open yet. In E2 you pick one root folder — internal storage or a USB drive — and ei stays inside it, with a hard stop on any escape attempt.',
    phase: 'lands in E2 · workspace',
  },
  spark: {
    title: 'spark',
    body: 'The prompt surface is not wired yet. E1 brings the run loop, Ask / Debug / Build modes, the plan card and the write gate with hunk-diff approval.',
    phase: 'lands in E1 · agent core',
  },
  library: {
    title: 'library',
    body: 'No sources yet. E4 adds share-sheet intake, dedupe, readable excerpts, BM25 search and citations. Fetched page text is always treated as data, never instructions.',
    phase: 'lands in E4 · library',
  },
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
      <b>Foundation only.</b> This build is E0: identity, shell, tokens and the evidence pipeline.
      The dock is structure, not function — every tab says honestly what it does not do yet.
    </div>
    <div class="ei-status-row">
      <span class="ei-chip">evolution: baseline</span>
      <span class="ei-chip">memory: off</span>
      <span class="ei-chip">providers: none</span>
    </div>
    <div class="ei-stamp" aria-label="build stamp">
      <span>build ${stampLine()}</span>
      <span>stamp is generated from git HEAD at build time</span>
    </div>
  </section>`;
}

export function renderScreen(tab: TabId): string {
  if (tab === 'home') return homeScreen();
  const p = PLACEHOLDERS[tab];
  return `<section class="ei-empty">
    ${wordmarkSvg()}
    <h1>${p.title}</h1>
    <p>${p.body}</p>
    <div class="ei-note"><b>not built yet.</b> ${p.phase}</div>
  </section>`;
}
