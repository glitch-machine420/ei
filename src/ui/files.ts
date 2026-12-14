import { assertWorkspaceRelative, EiWorkspace, type RootInfo, type WorkspaceEntry } from '../workspace/native';

let root: RootInfo = { selected: false };
let cwd = '';
let entries: WorkspaceEntry[] = [];
let preview: { path: string; text: string } | null = null;
let error = '';
let busy = false;
let loaded = false;

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function human(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function renderCrumbs(): string {
  const parts = cwd ? cwd.split('/') : [];
  const crumbs = [`<button class="ei-crumb" data-nav="">${esc(root.name ?? 'root')}</button>`];
  let acc = '';
  for (const p of parts) {
    acc = acc ? `${acc}/${p}` : p;
    crumbs.push(`<span class="ei-crumb-sep">/</span><button class="ei-crumb" data-nav="${esc(acc)}">${esc(p)}</button>`);
  }
  return `<div class="ei-crumbs">${crumbs.join('')}</div>`;
}

function renderEntries(): string {
  if (!entries.length) return `<div class="ei-note">This folder is empty.</div>`;
  return `<ul class="ei-files" data-testid="file-list">${entries
    .map(
      (e) => `<li class="ei-file" data-path="${esc(e.path)}">
        <button class="ei-file-main" data-${e.isDirectory ? 'dir' : 'file'}="${esc(e.path)}">
          <span class="ei-file-icon">${e.isDirectory ? '▸' : '·'}</span>
          <span class="ei-file-name">${esc(e.name)}</span>
          <span class="ei-file-meta">${e.isDirectory ? 'folder' : human(e.size)}</span>
        </button>
        <button class="ei-file-del" data-del="${esc(e.path)}" aria-label="move to trash">✕</button>
      </li>`,
    )
    .join('')}</ul>`;
}

function render(): void {
  const mount = document.getElementById('ei-files');
  if (!mount) return;
  mount.innerHTML = `<div class="ei-spark">
    ${
      !root.selected
        ? `<div class="ei-empty" style="padding-top:8px">
             <h1>choose a root folder</h1>
             <p>ei works inside exactly one folder and cannot step outside it. Pick internal storage or a USB drive — the permission is kept across restarts.</p>
             <button class="ei-btn ei-btn-primary" data-action="pick-root" ${busy ? 'disabled' : ''}>choose folder</button>
           </div>`
        : `<div class="ei-chips-row">
             <span class="ei-chip is-ok">${esc(root.kind ?? 'root')}</span>
             <span class="ei-chip">${esc(root.name ?? '')}</span>
             <span class="ei-chip">${root.writable ? 'read/write' : 'read only'}</span>
           </div>
           ${renderCrumbs()}
           <div class="ei-actions">
             <button class="ei-btn" data-action="new-folder" ${busy ? 'disabled' : ''}>new folder</button>
             <button class="ei-btn" data-action="init-home" ${busy ? 'disabled' : ''}>create ei-home</button>
             <button class="ei-btn" data-action="refresh" ${busy ? 'disabled' : ''}>refresh</button>
           </div>
           ${error ? `<div class="ei-status is-err" data-testid="files-error">${esc(error)}</div>` : ''}
           ${renderEntries()}
           ${
             preview
               ? `<section class="ei-card" data-testid="file-preview">
                    <div class="ei-card-head"><span class="ei-card-kicker">preview</span><span class="ei-mono">${esc(preview.path)}</span></div>
                    <pre class="ei-preview">${esc(preview.text.slice(0, 4000))}</pre>
                  </section>`
               : ''
           }`
    }
  </div>`;

  mount.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
    b.addEventListener('click', () => void act(b.dataset.action!)),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((b) =>
    b.addEventListener('click', () => void openDir(b.dataset.nav ?? '')),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((b) =>
    b.addEventListener('click', () => void openDir(b.dataset.dir!)),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-file]').forEach((b) =>
    b.addEventListener('click', () => void openFile(b.dataset.file!)),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) =>
    b.addEventListener('click', () => void trash(b.dataset.del!)),
  );
}

async function refreshRoot(): Promise<void> {
  root = await EiWorkspace.getRoot();
}

async function openDir(path: string): Promise<void> {
  try {
    const safe = path === '' ? '' : assertWorkspaceRelative(path);
    const res = await EiWorkspace.list({ path: safe });
    cwd = path;
    entries = res.entries;
    preview = null;
    error = '';
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  render();
}

async function openFile(path: string): Promise<void> {
  try {
    const res = await EiWorkspace.readText({ path: assertWorkspaceRelative(path) });
    preview = { path: res.path, text: res.text };
    error = '';
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  render();
}

async function act(action: string): Promise<void> {
  if (busy) return;
  busy = true;
  render();
  try {
    if (action === 'pick-root') {
      const picked = await EiWorkspace.pickRoot();
      root = picked;
      if (picked.selected) {
        await EiWorkspace.initHome();
        await openDir('');
      }
    } else if (action === 'refresh') {
      await openDir(cwd);
    } else if (action === 'init-home') {
      await EiWorkspace.initHome();
      await openDir(cwd);
    } else if (action === 'new-folder') {
      const name = window.prompt('folder name');
      if (name && !name.includes('/') && name !== '..') {
        await EiWorkspace.mkdir({ path: assertWorkspaceRelative(cwd ? `${cwd}/${name}` : name) });
        await openDir(cwd);
      }
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  busy = false;
  render();
}

async function trash(path: string): Promise<void> {
  try {
    await EiWorkspace.delete({ path: assertWorkspaceRelative(path) });
    await openDir(cwd);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    render();
  }
}

export async function mountFiles(): Promise<void> {
  if (!loaded) {
    loaded = true;
    try {
      await refreshRoot();
      if (root.selected) await openDir('');
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  render();
}
