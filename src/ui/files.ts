import {
  assertWorkspaceRelative,
  EiWorkspace,
  type CopyProgress,
  type CopyState,
  type RootInfo,
  type TrashEntry,
  type WorkspaceEntry,
} from '../workspace/native';
import { assessRootBreadth, broadRootNotice, type RootBreadth } from '../workspace/rootguard';
import { esc } from '../core/escape';
import { openSheet, syncSheet } from '../core/sheet';
import {
  assertTransferScope,
  baseName,
  joinRel,
  humanBytes,
  percentOf,
  summarizeTransfer,
} from '../workspace/transfer';

const ACK_KEY = 'ei-root-ack:';

let root: RootInfo = { selected: false };
let breadth: RootBreadth | null = null;
let acked = false;
let cwd = '';
let entries: WorkspaceEntry[] = [];
let preview: { path: string; text: string } | null = null;
let error = '';
let busy = false;
let loaded = false;

type Sheet =
  | { kind: 'dest'; mode: 'copy' | 'move'; from: string; fromIsDir: boolean; dir: string; dirs: WorkspaceEntry[] }
  | { kind: 'conflict'; mode: 'copy' | 'move'; from: string; to: string }
  | { kind: 'confirm'; title: string; body: string; action: string; arg: string };

let rowMenu: { path: string; isDir: boolean } | null = null;
let sheet: Sheet | null = null;

interface Transfer {
  mode: 'copy' | 'move';
  from: string;
  to: string;
  copyId: string;
  percent: number;
  paused: boolean;
  state: string;
  startedAt: number;
  bytes: number;
}
let transfer: Transfer | null = null;
let summary = '';

let trashOpen = false;
let trashEntries: TrashEntry[] = [];

function human(size: number): string {
  return humanBytes(size);
}

function isAcked(uri?: string): boolean {
  if (!uri) return false;
  try {
    return localStorage.getItem(ACK_KEY + uri) === '1';
  } catch {
    return false;
  }
}

function ackRoot(uri?: string): void {
  if (!uri) return;
  try {
    localStorage.setItem(ACK_KEY + uri, '1');
  } catch {
    /* a full quota must not block the confirmation in this session */
  }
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

function renderRootWarning(): string {
  if (!breadth?.broad || acked) return '';
  return `<section class="ei-card ei-warn" data-testid="root-warning">
    <div class="ei-card-head"><span class="ei-card-kicker">check this folder</span></div>
    <p>${esc(broadRootNotice(breadth))}</p>
    <ul class="ei-why">${breadth.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    <p class="ei-muted">A dedicated folder keeps ei's files apart from everything else, and makes the trash and ei-home easy to find. Create an "${esc(breadth.suggestName)}" folder in your file manager, then pick that folder here.</p>
    <div class="ei-actions">
      <button class="ei-btn ei-btn-primary" data-action="pick-root">choose another folder</button>
      <button class="ei-btn" data-action="ack-root">use this folder anyway</button>
    </div>
  </section>`;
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
        <button class="ei-file-op" data-menu="${esc(e.path)}" data-isdir="${e.isDirectory ? '1' : '0'}" aria-label="actions">···</button>
      </li>`,
    )
    .join('')}</ul>`;
}

function renderTransfer(): string {
  if (!transfer) return summary ? `<div class="ei-status is-ok" data-testid="transfer-summary">${esc(summary)}</div>` : '';
  const t = transfer;
  const pct = t.percent;
  return `<section class="ei-card" data-testid="transfer-active">
    <div class="ei-card-head">
      <span class="ei-card-kicker">${t.mode === 'move' ? 'moving' : 'copying'}</span>
      <span class="ei-mono">${esc(t.from)} → ${esc(t.to)}</span>
    </div>
    <div class="ei-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" data-testid="transfer-percent">
      <div class="ei-progress-bar" style="width:${pct}%"></div>
    </div>
    <div class="ei-status ${t.paused ? 'is-warn' : ''}" data-testid="transfer-state">
      ${
        t.paused
          ? 'External drive disconnected. Operation paused.'
          : `${t.state} · ${pct}% of ${human(t.bytes)}`
      }
    </div>
    <div class="ei-actions">
      <button class="ei-btn" data-action="cancel-copy">cancel</button>
    </div>
  </section>`;
}

function renderTrash(): string {
  if (!trashOpen) return '';
  return `<section class="ei-card" data-testid="trash-view">
    <div class="ei-card-head"><span class="ei-card-kicker">trash</span><span class="ei-chip">${trashEntries.length}</span></div>
    ${
      trashEntries.length === 0
        ? `<div class="ei-note">The trash is empty. Deleted files and folders wait here until you purge them.</div>`
        : `<ul class="ei-files" data-testid="trash-list">${trashEntries
            .map(
              (t) => `<li class="ei-file" data-trash-id="${esc(t.id)}">
                <span class="ei-file-main">
                  <span class="ei-file-icon">${t.kind === 'directory' ? '▸' : '·'}</span>
                  <span class="ei-file-name">${esc(t.name)}</span>
                  <span class="ei-file-meta">${t.originalPath ? esc(t.originalPath) : 'unknown origin'} · ${human(t.bytes)}</span>
                </span>
                <span class="ei-file-ops">
                  <button class="ei-file-op" data-restore="${esc(t.id)}">restore</button>
                  <button class="ei-file-op" data-purge="${esc(t.id)}">purge</button>
                </span>
              </li>`,
            )
            .join('')}</ul>`
    }
    <div class="ei-actions"><button class="ei-btn" data-action="close-trash">close trash</button></div>
  </section>`;
}

function renderRowMenu(): string {
  if (!rowMenu) return '';
  const name = rowMenu.path.split('/').pop() ?? rowMenu.path;
  return `<div class="ei-sheet-wrap" data-testid="row-menu-wrap"><div class="ei-sheet" data-testid="row-menu">
    <div class="ei-card-head"><span class="ei-card-kicker">actions</span><span class="ei-mono">${esc(name)}</span></div>
    <div class="ei-actions">
      <button class="ei-btn" data-menu-copy="1">copy</button>
      <button class="ei-btn" data-menu-move="1">move</button>
      <button class="ei-btn" data-menu-del="1">move to trash</button>
      <button class="ei-btn ei-btn-ghost" data-menu-cancel="1">cancel</button>
    </div>
  </div></div>`;
}

function renderSheet(): string {
  if (!sheet) return '';
  if (sheet.kind === 'dest') {
    const crumbs = [`<button class="ei-crumb" data-dest-nav="">${esc(root.name ?? 'root')}</button>`];
    let acc = '';
    for (const p of sheet.dir ? sheet.dir.split('/') : []) {
      acc = acc ? `${acc}/${p}` : p;
      crumbs.push(`<span class="ei-crumb-sep">/</span><button class="ei-crumb" data-dest-nav="${esc(acc)}">${esc(p)}</button>`);
    }
    return `<div class="ei-sheet-wrap" data-testid="dest-sheet">
      <div class="ei-sheet">
        <div class="ei-card-head">
          <span class="ei-card-kicker">${sheet.mode} to…</span>
          <span class="ei-mono">${esc(baseName(sheet.from))}</span>
        </div>
        <div class="ei-crumbs">${crumbs.join('')}</div>
        <ul class="ei-files">${sheet.dirs
          .map(
            (d) => `<li class="ei-file"><button class="ei-file-main" data-dest-dir="${esc(d.path)}">
              <span class="ei-file-icon">▸</span><span class="ei-file-name">${esc(d.name)}</span>
            </button></li>`,
          )
          .join('')}</ul>
        <div class="ei-actions">
          <button class="ei-btn ei-btn-primary" data-action="dest-here">${sheet.mode} here</button>
          <button class="ei-btn" data-action="dest-cancel">cancel</button>
        </div>
      </div>
    </div>`;
  }
  if (sheet.kind === 'conflict') {
    return `<div class="ei-sheet-wrap" data-testid="conflict-sheet">
      <div class="ei-sheet">
        <div class="ei-card-head"><span class="ei-card-kicker">name already used</span></div>
        <p><span class="ei-mono">${esc(sheet.to)}</span> already exists in that folder. ei never overwrites silently.</p>
        <div class="ei-actions">
          <button class="ei-btn" data-action="conflict-overwrite">overwrite it</button>
          <button class="ei-btn ei-btn-primary" data-action="conflict-cancel">cancel</button>
        </div>
      </div>
    </div>`;
  }
  return `<div class="ei-sheet-wrap" data-testid="confirm-sheet">
    <div class="ei-sheet">
      <div class="ei-card-head"><span class="ei-card-kicker">${esc(sheet.title)}</span></div>
      <p>${esc(sheet.body)}</p>
      <div class="ei-actions">
        <button class="ei-btn ei-btn-danger" data-action="${esc(sheet.action)}" data-arg="${esc(sheet.arg)}">confirm</button>
        <button class="ei-btn" data-action="sheet-close">cancel</button>
      </div>
    </div>
  </div>`;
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
        : `${renderRootWarning()}
           ${
             breadth?.broad && acked
               ? `<div class="ei-status is-warn" data-testid="root-broad-ack">broad root in use — ei keeps its own files in ei-home</div>`
               : ''
           }
           <div class="ei-chips-row">
             <span class="ei-chip is-ok">${esc(root.kind ?? 'root')}</span>
             <span class="ei-chip">${esc(root.name ?? '')}</span>
             <span class="ei-chip">${root.writable ? 'read/write' : 'read only'}</span>
             ${typeof root.entryCount === 'number' && root.entryCount >= 0 ? `<span class="ei-chip">${root.entryCount} entries</span>` : ''}
           </div>
           ${
             breadth?.broad && !acked
               ? ''
               : `${renderCrumbs()}
           <div class="ei-actions">
             <button class="ei-btn" data-action="new-folder" ${busy ? 'disabled' : ''}>new folder</button>
             <button class="ei-btn" data-action="init-home" ${busy ? 'disabled' : ''}>create ei-home</button>
             <button class="ei-btn" data-action="refresh" ${busy ? 'disabled' : ''}>refresh</button>
             <button class="ei-btn" data-action="toggle-trash" ${busy ? 'disabled' : ''}>trash</button>
           </div>
           ${error ? `<div class="ei-status is-err" data-testid="files-error">${esc(error)}</div>` : ''}
           ${renderTransfer()}
           ${renderTrash()}
           ${renderEntries()}
           ${
             preview
               ? `<section class="ei-card" data-testid="file-preview">
                    <div class="ei-card-head"><span class="ei-card-kicker">preview</span><span class="ei-mono">${esc(preview.path)}</span></div>
                    <pre class="ei-preview">${esc(preview.text.slice(0, 4000))}</pre>
                  </section>`
               : ''
           }`
           }`
           }${renderSheet()}${renderRowMenu()}
  </div>`;

  const on = (sel: string, fn: (b: HTMLButtonElement) => void) =>
    mount.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => b.addEventListener('click', () => fn(b)));

  on('[data-action]', (b) => void act(b.dataset.action!));
  on('[data-nav]', (b) => void openDir(b.dataset.nav ?? ''));
  on('[data-dir]', (b) => void openDir(b.dataset.dir!));
  on('[data-file]', (b) => void openFile(b.dataset.file!));
  on('[data-del]', (b) => void trashPath(b.dataset.del!));
  on('[data-menu]', (b) => {
    rowMenu = { path: b.dataset.menu!, isDir: b.dataset.isdir === '1' };
    render();
  });
  on('[data-menu-cancel]', () => {
    rowMenu = null;
    render();
  });
  on('[data-menu-copy]', () => {
    const m = rowMenu;
    rowMenu = null;
    void startPickDest('copy', m!.path, m!.isDir);
  });
  on('[data-menu-move]', () => {
    const m = rowMenu;
    rowMenu = null;
    void startPickDest('move', m!.path, m!.isDir);
  });
  on('[data-menu-del]', () => {
    const m = rowMenu;
    rowMenu = null;
    void trashPath(m!.path);
  });
  on('[data-copy]', (b) => void startPickDest('copy', b.dataset.copy!, b.dataset.isdir === '1'));
  on('[data-move]', (b) => void startPickDest('move', b.dataset.move!, b.dataset.isdir === '1'));
  on('[data-dest-dir]', (b) => void destDir(b.dataset.destDir!));
  on('[data-dest-nav]', (b) => void destDir(b.dataset.destNav ?? ''));
  on('[data-restore]', (b) => void restoreItem(b.dataset.restore!));
  on('[data-purge]', (b) => void askPurge(b.dataset.purge!));
  on('[data-arg]', (b) => void confirmAction(b.dataset.action!, b.dataset.arg!));

  // G4: sheets ride the primitive. dest/conflict/confirm overlays never
  // backdrop-dismiss (explicit buttons only); Escape/back cancel.
  // Preview/trash are inline panels: same Escape/back/focus behaviour, no
  // backdrop. Transfer is a non-modal progress surface — deliberately not
  // a sheet (scroll-lock/trap would obstruct monitoring a long copy).
  const wrap = mount.querySelector<HTMLElement>('.ei-sheet-wrap');
  if (rowMenu) {
    const rmWrap = mount.querySelector<HTMLElement>('[data-testid="row-menu-wrap"]');
    if (rmWrap) {
      openSheet({
        key: 'files-row-menu',
        host: rmWrap,
        dismissOnBackdrop: true,
        onClose: () => {
          rowMenu = null;
          render();
        },
      });
    }
  } else {
    syncSheet('files-row-menu', null);
  }
  if (sheet && wrap) {
    openSheet({
      key: 'files-sheet',
      host: wrap,
      dismissOnBackdrop: false,
      onClose: (reason) => {
        if (reason !== 'api') {
          sheet = null;
          render();
        }
      },
    });
  } else {
    syncSheet('files-sheet', null);
    const pv = mount.querySelector<HTMLElement>('[data-testid="file-preview"]');
    const tv = mount.querySelector<HTMLElement>('[data-testid="trash-view"]');
    if (pv) {
      openSheet({
        key: 'files-preview',
        host: pv,
        dismissOnBackdrop: false,
        onClose: (reason) => {
          if (reason !== 'api') {
            preview = null;
            render();
          }
        },
      });
    } else if (tv) {
      openSheet({
        key: 'files-trash',
        host: tv,
        dismissOnBackdrop: false,
        onClose: (reason) => {
          if (reason !== 'api') {
            trashOpen = false;
            render();
          }
        },
      });
    } else {
      syncSheet('files-preview', null);
      syncSheet('files-trash', null);
    }
  }
}

async function refreshRoot(): Promise<void> {
  root = await EiWorkspace.inspectRoot();
  breadth = root.selected
    ? assessRootBreadth({
        name: root.name,
        kind: root.kind,
        entryCount: root.entryCount ?? null,
        volumeRoot: root.volumeRoot ?? false,
      })
    : null;
  acked = isAcked(root.uri);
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
  if (busy && action !== 'cancel-copy') return;
  busy = true;
  try {
    if (action === 'pick-root') {
      const picked = await EiWorkspace.pickRoot();
      root = picked;
      if (picked.selected) {
        await EiWorkspace.initHome();
        await refreshRoot();
        await openDir('');
      }
    } else if (action === 'ack-root') {
      ackRoot(root.uri);
      acked = true;
      await openDir(cwd);
    } else if (action === 'refresh') {
      await openDir(cwd);
    } else if (action === 'init-home') {
      await EiWorkspace.initHome();
      await openDir(cwd);
    } else if (action === 'new-folder') {
      const name = window.prompt('folder name');
      if (name && !name.includes('/') && name !== '..') {
        await EiWorkspace.mkdir({ path: joinRel(cwd, name) });
        await openDir(cwd);
      }
    } else if (action === 'toggle-trash') {
      trashOpen = !trashOpen;
      if (trashOpen) trashEntries = (await EiWorkspace.trashList()).entries;
    } else if (action === 'close-trash') {
      trashOpen = false;
    } else if (action === 'dest-here') {
      await runTransfer();
    } else if (action === 'dest-cancel') {
      sheet = null;
    } else if (action === 'conflict-overwrite') {
      await runTransfer(true);
    } else if (action === 'conflict-cancel') {
      sheet = null;
      summary = `${transfer?.mode ?? 'copy'} cancelled — nothing was overwritten`;
      transfer = null;
    } else if (action === 'sheet-close') {
      sheet = null;
    } else if (action === 'cancel-copy') {
      await EiWorkspace.cancelCopy();
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  busy = false;
  render();
}

async function startPickDest(mode: 'copy' | 'move', from: string, isDir: boolean): Promise<void> {
  try {
    assertWorkspaceRelative(from);
    const res = await EiWorkspace.list({ path: '' });
    sheet = {
      kind: 'dest',
      mode,
      from,
      fromIsDir: isDir,
      dir: '',
      dirs: res.entries.filter((e) => e.isDirectory),
    };
    error = '';
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  render();
}

async function destDir(dir: string): Promise<void> {
  if (sheet?.kind !== 'dest') return;
  try {
    const res = await EiWorkspace.list({ path: dir === '' ? '' : assertWorkspaceRelative(dir) });
    sheet = { ...sheet, dir, dirs: res.entries.filter((e) => e.isDirectory) };
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  render();
}

function errorCode(e: unknown): string {
  const anyE = e as { code?: string; message?: string };
  if (anyE?.code) return anyE.code;
  const m = anyE?.message ?? String(e);
  if (/already exists/i.test(m)) return 'ECONFLICT';
  if (/unavailable|disconnected/i.test(m)) return 'EUNAVAILABLE';
  return '';
}

async function runTransfer(overwrite = false): Promise<void> {
  if (sheet?.kind !== 'dest' && sheet?.kind !== 'conflict') return;
  const mode = sheet.mode;
  const from = sheet.from;
  const fromIsDir = sheet.kind === 'dest' ? sheet.fromIsDir : false;
  let to: string;
  if (sheet.kind === 'dest') {
    const name = baseName(from);
    to = joinRel(sheet.dir, name);
  } else {
    to = sheet.to;
  }
  // Refuse nonsense before touching the filesystem: a folder into itself, or a
  // "copy" that would land on top of the source.
  try {
    assertTransferScope(from, to, fromIsDir);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    sheet = null;
    render();
    return;
  }
  const copyId = `t${Date.now()}`;
  sheet = null;
  transfer = {
    mode,
    from,
    to,
    copyId,
    percent: 0,
    paused: false,
    state: 'copying',
    startedAt: Date.now(),
    bytes: 0,
  };
  summary = '';
  render();
  try {
    const res = await EiWorkspace.copy({ from, to, copyId, overwrite, move: mode === 'move' });
    const t = transfer;
    transfer = null;
    summary = summarizeTransfer({
      mode,
      bytes: res.bytes ?? t?.bytes ?? 0,
      durationMs: Date.now() - (t?.startedAt ?? Date.now()),
      to: res.to ?? to,
      cancelled: res.cancelled,
    });
    if (!res.cancelled) await openDir(cwd);
  } catch (e) {
    const code = errorCode(e);
    const t = transfer;
    transfer = null;
    if (code === 'ECONFLICT') {
      sheet = { kind: 'conflict', mode, from, to };
    } else if (code === 'EUNAVAILABLE') {
      summary = 'the drive stayed disconnected, so nothing was written';
    } else {
      summary = `${mode} failed: ${(e as Error)?.message ?? String(e)}`;
    }
    if (t) error = '';
  }
  render();
}

async function trashPath(path: string): Promise<void> {
  try {
    await EiWorkspace.trash({ path: assertWorkspaceRelative(path) });
    if (trashOpen) trashEntries = (await EiWorkspace.trashList()).entries;
    await openDir(cwd);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    render();
  }
}

async function restoreItem(id: string): Promise<void> {
  try {
    await EiWorkspace.restore({ id });
    trashEntries = (await EiWorkspace.trashList()).entries;
    summary = `restored ${id}`;
    await openDir(cwd);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    render();
  }
}

function askPurge(id: string): void {
  sheet = {
    kind: 'confirm',
    title: 'purge permanently?',
    body: `${id} is removed for good. This cannot be undone.`,
    action: 'confirm-purge',
    arg: id,
  };
  render();
}

async function confirmAction(action: string, arg: string): Promise<void> {
  if (action !== 'confirm-purge') return;
  try {
    await EiWorkspace.purge({ id: arg, confirm: true });
    trashEntries = (await EiWorkspace.trashList()).entries;
    summary = `purged ${arg}`;
    sheet = null;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    sheet = null;
  }
  render();
}

let wired = false;
function wireBridgeEvents(): void {
  if (wired) return;
  wired = true;
  void EiWorkspace.addListener('copyProgress', (p: CopyProgress) => {
    if (!transfer || p.copyId !== transfer.copyId) return;
    transfer.percent = percentOf(p.bytes, p.total);
    transfer.bytes = p.total || p.bytes;
    render();
  });
  void EiWorkspace.addListener('copyState', (s: CopyState) => {
    if (!transfer || s.copyId !== transfer.copyId) return;
    transfer.state = s.state;
    transfer.paused = s.state === 'paused';
    if (s.state === 'resumed') transfer.paused = false;
    render();
  });
}

let refreshing = false;
export async function mountFiles(): Promise<void> {
  wireBridgeEvents();
  // Every visit re-reads the folder: coming back to Files must never show a
  // listing from before another screen (or the agent) changed something.
  if (!refreshing) {
    refreshing = true;
    try {
      await refreshRoot();
      if (root.selected) await openDir(loaded ? cwd : '');
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    loaded = true;
    refreshing = false;
  }
  render();
}
