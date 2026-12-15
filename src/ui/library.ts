/**
 * Library page UI (E4a T4) + share intake sheet (E4a T2).
 *
 * Header (back, Library, search, settings), folder chips, one date-grouped list
 * of cards with a source tile, domain/time, fetched title (never derived from
 * the take), take quote block, tier badge and status dot. Swipe left deletes
 * with Undo, swipe right opens a folder picker, long-press selects. Collapsed
 * composer with a clipboard "Save <domain>?" shortcut. Pitch-black tokens only.
 */

import { parseLink } from '../library/canonical';
import { consumePendingShare, drainScheduledResults, fetchItem, library, onShare, returnToSource, saveLink } from '../library/runtime';
import { exportLibrarySnapshot, importLibrarySnapshot, LIBRARY_SNAPSHOT_DIR } from '../library/snapshot';
import { setAskWithSelection } from '../library/composer';
import { TIERS, type LibraryItem, type Tier } from '../library/types';
import { EiWorkspace } from '../workspace/native';
import { esc } from '../core/escape';
import { openSheet, syncSheet } from '../core/sheet';

function tierLabel(tier: Tier): string {
  if (tier === 'Unrated') return 'no rating yet';
  return tier.toLowerCase();
}

function humanTime(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function dayGroup(ms: number, now = Date.now()): 'Today' | 'Yesterday' | 'Earlier' {
  const start = (d: number) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  };
  const today = start(now);
  const day = 86_400_000;
  if (ms >= today) return 'Today';
  if (ms >= today - day) return 'Yesterday';
  return 'Earlier';
}

type Panel = 'list' | 'settings';

interface UndoState {
  item: LibraryItem;
  timer: number;
}

interface ShareState {
  item: LibraryItem;
  deduped: boolean;
  touched: boolean;
  timer: number;
  snack: boolean;
  snackTimer: number;
}

interface UiState {
  folderId: string;
  search: string;
  searchOpen: boolean;
  panel: Panel;
  composerOpen: boolean;
  composerUrl: string;
  composerTake: string;
  clipboardUrl: string | null;
  selection: Set<string>;
  moveId: string | null;
  notice: string;
  undo: UndoState | null;
  share: ShareState | null;
  tierDomain: string;
  tierValue: Tier;
  openId: string | null;
}

const state: UiState = {
  folderId: 'all',
  search: '',
  searchOpen: false,
  panel: 'list',
  composerOpen: false,
  composerUrl: '',
  composerTake: '',
  clipboardUrl: null,
  selection: new Set(),
  moveId: null,
  notice: '',
  undo: null,
  share: null,
  tierDomain: '',
  tierValue: 'Unrated',
  openId: null,
};

/** Opens one item when a citation chip is followed from Spark. */
export function openLibraryItem(id: string): void {
  state.openId = /^lib-\d+$/.test(id) ? id : null;
  state.panel = 'list';
  if (state.openId) state.folderId = 'all';
}

let intakeStarted = false;

function itemTitle(it: LibraryItem): string {
  // Fetched title, else the domain. NEVER derived from the take.
  return it.title && it.title.trim() ? it.title : it.domain;
}

function statusLabel(it: LibraryItem): string {
  switch (it.fetchStatus) {
    case 'indexed':
      return 'indexed';
    case 'fetching':
      return 'fetching';
    case 'pending':
      return 'waiting';
    case 'metadata-only':
      return 'metadata only';
    case 'private':
      return 'private';
    default:
      if (it.error === 'tls-chain-untrusted') return 'could not verify securely';
      return it.retryScheduled ? 'retry scheduled' : 'failed';
  }
}

function statusClass(it: LibraryItem): string {
  if (it.fetchStatus === 'indexed') return 'is-indexed';
  if (it.fetchStatus === 'fetching' || it.fetchStatus === 'pending') return 'is-fetching';
  if (it.fetchStatus === 'metadata-only') return 'is-meta';
  if (it.fetchStatus === 'private') return 'is-private';
  return 'is-failed';
}

function filteredItems(): LibraryItem[] {
  const q = state.search.trim().toLowerCase();
  return library().items({ folderId: state.folderId }).filter((it) => {
    if (!q) return true;
    const hay = `${it.title ?? ''} ${it.domain} ${it.url} ${it.ownerTake} ${it.excerpt}`.toLowerCase();
    return hay.includes(q);
  });
}

function failedReason(it: LibraryItem): string {
  const e = it.error ?? '';
  if (e === 'tls-chain-untrusted') {
    return "This site couldn't be verified securely on this phone. Your link and note are kept.";
  }
  if (e.includes('too large') || e.includes('exceeds')) {
    return 'This page is too large for "e"i to save. Your link and note are kept.';
  }
  if (e.includes('login') || e.includes('private')) {
    return 'This page looks private, so "e"i did not fetch it. Your link and note are kept.';
  }
  if (e.includes('timeout') || e.includes('timed out') || e.includes('network')) {
    return "This page took too long to load. Tap retry when you're back online.";
  }
  return 'This page could not be saved. Your link and note are kept.';
}

function renderCard(it: LibraryItem): string {
  const selected = state.selection.has(it.id);
  const letter = (it.domain || '?').slice(0, 1).toUpperCase();
  const tile = `<span class="ei-lib-tile${it.fetchStatus === 'failed' ? ' is-warn' : ''}" aria-hidden="true">${esc(letter)}</span>`;
  const dot = `<span class="ei-lib-dot ${statusClass(it)}" data-lib-status="${esc(it.fetchStatus)}" title="${esc(statusLabel(it))}" aria-label="${esc(statusLabel(it))}"></span>`;
  const failed = it.fetchStatus === 'failed';
  const ops = failed
    ? `<div class="ei-lib-ops">
        <button class="ei-lib-op" data-lib-retry="${esc(it.id)}">retry</button>
        <button class="ei-lib-op" data-lib-mark-metadata="${esc(it.id)}">keep as link only</button>
        <a class="ei-lib-op" href="${esc(it.url)}" target="_blank" rel="noopener">open original</a>
      </div>`
    : `<div class="ei-lib-ops">
        <button class="ei-lib-op" data-lib-select="${esc(it.id)}" aria-label="select">${selected ? 'select ✓' : 'select'}</button>
        <button class="ei-lib-op" data-lib-move="${esc(it.id)}" aria-label="move to folder">move</button>
        <button class="ei-lib-op is-hot" data-lib-delete="${esc(it.id)}" aria-label="delete">delete</button>
      </div>`;
  return `<article class="ei-lib-card${selected ? ' is-selected' : ''}${failed ? ' is-warn' : ''}" data-lib-card="${esc(it.id)}" data-lib-item="${esc(it.id)}" tabindex="0">
    <div class="ei-lib-card-head">
      ${tile}
      <div class="ei-lib-headtext">
        <span class="ei-lib-domain">${dot} ${esc(it.domain)} <span class="ei-lib-time">· ${esc(humanTime(it.addedAt))} · ${esc(statusLabel(it))}</span></span>
        <span class="ei-lib-title" data-lib-title="${esc(it.id)}">${esc(itemTitle(it))}</span>
      </div>
    </div>
    ${failed ? `<p class="ei-lib-failed-note">${esc(failedReason(it))}</p>` : ''}
    ${it.ownerTake ? `<blockquote class="ei-lib-take" data-lib-take="${esc(it.id)}">${esc(it.ownerTake)}</blockquote>` : ''}
    <span class="ei-lib-tier" data-lib-tier="${esc(it.id)}">${esc(tierLabel(it.tier))}</span>
    ${ops}
  </article>`;
}

function renderChips(): string {
  const folders = library().folders();
  const chip = (id: string, label: string) =>
    `<button class="ei-chip ${state.folderId === id ? 'is-ok' : ''}" data-lib-folder="${esc(id)}">${esc(label)}</button>`;
  return `<div class="ei-lib-chips" role="tablist" aria-label="folders">
    ${chip('all', 'All')}
    ${folders.map((f) => chip(f.id, f.name)).join('')}
    <button class="ei-chip" data-lib-add-folder="1" aria-label="new folder">+</button>
  </div>`;
}

function renderList(): string {
  const items = filteredItems();
  if (!items.length) {
    if (state.search.trim()) {
      return `<div class="ei-note" data-testid="library-empty">No saved pages match that search.</div>`;
    }
    return `<div class="ei-note" data-testid="library-empty">No links here yet. Share a link from any app or paste one below — it is saved at once in ${esc(library().folder(library().lastFolderId())?.name ?? 'General')}.</div>`;
  }
  const groups: Record<string, LibraryItem[]> = { Today: [], Yesterday: [], Earlier: [] };
  for (const it of items) groups[dayGroup(it.addedAt)].push(it);
  return (['Today', 'Yesterday', 'Earlier'] as const)
    .filter((g) => groups[g].length)
    .map((g) => `<section class="ei-lib-group" data-lib-group="${g}">
      <h2 class="ei-lib-group-title">${g}</h2>
      ${groups[g].map(renderCard).join('')}
    </section>`)
    .join('');
}

function renderSelectionBar(): string {
  if (!state.selection.size) return '';
  return `<div class="ei-lib-selbar" data-testid="library-selection">
    <span>${state.selection.size} selected</span>
    <span class="ei-lib-spacer"></span>
    <button data-lib-ask="1" data-testid="ask-with-selection">ask "e"i with these</button>
    <button data-lib-sel-move="1">move</button>
    <button data-lib-sel-delete="1">delete</button>
    <button data-lib-sel-clear="1">clear</button>
  </div>`;
}

function renderMovePicker(): string {
  if (!state.moveId) return '';
  const folders = library().folders();
  return `<div class="ei-sheet-wrap" data-testid="library-move-sheet">
    <div class="ei-sheet">
      <div class="ei-card-head"><span class="ei-card-kicker">move to folder</span></div>
      <div class="ei-lib-chips">${folders
        .map((f) => `<button class="ei-btn" data-lib-move-to="${esc(f.id)}">${esc(f.name)}</button>`)
        .join('')}</div>
      <div class="ei-actions"><button class="ei-btn" data-lib-move-cancel="1">cancel</button></div>
    </div>
  </div>`;
}

function renderOpenItem(): string {
  if (!state.openId) return '';
  const it = library().get(state.openId);
  if (!it) return `<div class="ei-status is-err" data-testid="library-open-missing">That item is no longer in the library (${esc(state.openId)}).</div>`;
  if (it.fetchStatus === 'private') {
    return `<section class="ei-card ei-lib-detail" data-testid="library-item-detail" data-open-id="${esc(it.id)}">
      <div class="ei-card-head"><span class="ei-card-kicker">${esc(it.id)}</span><button class="ei-chip" data-lib-open-close="1">close</button></div>
      <h2>${esc(itemTitle(it))}</h2>
      <div class="ei-note">This item is private (${esc(it.privateReason ?? 'login wall or credential-looking link')}); its page text was never fetched, so there is no excerpt to show.</div>
    </section>`;
  }
  if (it.fetchStatus === 'failed' && it.error === 'tls-chain-untrusted') {
    return `<section class="ei-card ei-lib-detail" data-testid="library-item-detail" data-open-id="${esc(it.id)}">
      <div class="ei-card-head"><span class="ei-card-kicker">${esc(it.id)} · ${esc(tierLabel(it.tier))}</span><button class="ei-chip" data-lib-open-close="1">close</button></div>
      <h2>${esc(itemTitle(it))}</h2>
      <div class="ei-mono ei-lib-detail-domain">${esc(it.domain)} · could not verify securely</div>
      <div class="ei-note">This page's certificate chain is not trusted by this device. Its text was not fetched. The link and your take are kept.</div>
      <div class="ei-actions">
        <button class="ei-btn" data-lib-retry="${esc(it.id)}">Retry</button>
        <button class="ei-btn" data-lib-mark-metadata="${esc(it.id)}">save as metadata only</button>
      </div>
    </section>`;
  }
  return `<section class="ei-card ei-lib-detail" data-testid="library-item-detail" data-open-id="${esc(it.id)}">
    <div class="ei-card-head"><span class="ei-card-kicker">${esc(it.id)} · ${esc(tierLabel(it.tier))}</span><button class="ei-chip" data-lib-open-close="1">close</button></div>
    <h2>${esc(itemTitle(it))}</h2>
    <div class="ei-mono ei-lib-detail-domain">${esc(it.domain)} · ${esc(statusLabel(it))}</div>
    ${it.excerpt ? `<p class="ei-lib-detail-excerpt">${esc(it.excerpt)}</p>` : ''}
    ${it.fetchStatus === 'failed' ? `<p class="ei-note" style="margin-top:8px">${esc(failedReason(it))}</p>` : ''}
    ${it.ownerTake ? `<blockquote class="ei-lib-take">${esc(it.ownerTake)}</blockquote>` : ''}
    ${
      it.fetchStatus === 'failed'
        ? `<div class="ei-actions">
            <button class="ei-btn ei-btn-ghost" data-lib-retry="${esc(it.id)}">retry</button>
            <button class="ei-btn ei-btn-ghost" data-lib-mark-metadata="${esc(it.id)}">keep as link only</button>
            <a class="ei-btn ei-btn-ghost" href="${esc(it.url)}" target="_blank" rel="noopener">open original</a>
          </div>`
        : ''
    }
  </section>`;
}

function renderSettings(): string {
  const s = library();
  const tiers = s.tierMap();
  const rows = Object.entries(tiers)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([domain, tier]) => `<div class="ei-lib-tierrow" data-tier-row="${esc(domain)}">
        <span class="ei-mono">${esc(domain)}</span>
        <select class="ei-input ei-lib-select" data-tier-domain="${esc(domain)}">
          ${TIERS.map((t) => `<option value="${t}" ${t === tier ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>`,
    )
    .join('');
  return `<section class="ei-card" data-testid="library-settings">
    <div class="ei-card-head"><span class="ei-card-kicker">library settings</span></div>
    <label class="ei-lib-check">
      <input type="checkbox" data-lib-metadata="1" ${s.metadataOnly() ? 'checked' : ''} />
      <span>Metadata only — save title/domain only, never fetch or keep page text.</span>
    </label>
    <div class="ei-card-head"><span class="ei-card-kicker">domain tiers</span></div>
    <div class="ei-lib-tierlist">${rows || '<span class="ei-muted">no domains mapped yet</span>'}</div>
    <div class="ei-lib-tierrow">
      <input id="lib-tier-new-domain" class="ei-input" type="text" placeholder="example.org" />
      <select id="lib-tier-new-value" class="ei-input ei-lib-select">
        ${TIERS.map((t) => `<option value="${t}">${t}</option>`).join('')}
      </select>
      <button class="ei-btn" data-lib-tier-add="1">set</button>
    </div>
    <div class="ei-card-head"><span class="ei-card-kicker">snapshot</span></div>
    <div class="ei-actions">
      <button class="ei-btn" data-lib-export="1">export snapshot</button>
      <button class="ei-btn" data-lib-import="1">import latest</button>
    </div>
    <div class="ei-note">Snapshots are signed, line by line — a damaged line is skipped, never trusted.</div>
    <div class="ei-actions"><button class="ei-btn" data-lib-settings-close="1">back to library</button></div>
  </section>`;
}

function renderComposer(): string {
  if (!state.composerOpen) {
    return `<button class="ei-lib-composer-collapsed" data-lib-composer-open="1" data-testid="library-composer">Paste a link or share to ei</button>`;
  }
  const clip = state.clipboardUrl ? parseLink(state.clipboardUrl) : null;
  const clipDomain = clip && clip.ok ? clip.value.domain : null;
  return `<section class="ei-card ei-lib-composer" data-testid="library-composer-open">
    <div class="ei-card-head"><span class="ei-card-kicker">save a link</span></div>
    ${clipDomain ? `<button class="ei-clip-chip" data-lib-clipboard-save="1">⧉ save ${esc(clipDomain)} from your clipboard?</button>` : ''}
    <input id="lib-url-input" class="ei-input" type="url" inputmode="url" placeholder="https://…" value="${esc(state.composerUrl)}" data-testid="library-url-input" />
    <input id="lib-take-input" class="ei-input" type="text" placeholder="optional take (your note)" value="${esc(state.composerTake)}" />
    <div class="ei-actions">
      <button class="ei-btn ei-btn-ghost" data-lib-composer-close="1">cancel</button>
      <span class="ei-lib-spacer"></span>
      <button class="ei-btn ei-btn-primary" data-lib-save-url="1">save</button>
    </div>
  </section>`;
}

function renderUndo(): string {
  if (!state.undo) return '';
  return `<div class="ei-lib-undo" data-testid="library-undo">
    <span>Removed "${esc(itemTitle(state.undo.item))}"</span>
    <button data-lib-undo="1">Undo</button>
  </div>`;
}

function render(): void {
  const mount = document.getElementById('ei-library');
  if (mount) {
    mount.innerHTML = `<div class="ei-lib-page" data-testid="library-page">
      <div class="ei-lib-statline" data-testid="library-stats">${library().items().length} pages · ${library().folders().length} folders${library().items().some((i) => i.fetchStatus === 'failed') ? ` · <span class="ei-attn">${library().items().filter((i) => i.fetchStatus === 'failed').length} needs attention</span>` : ''}</div>
      <header class="ei-lib-header">
        <span class="ei-lib-spacer"></span>
        <button class="ei-lib-icon" data-lib-settings-toggle="1" aria-label="library settings">⚙</button>
      </header>
      <div class="ei-search-wrap">
        <span class="ei-search-ic" aria-hidden="true">⌕</span>
        <input id="lib-search" class="ei-input" type="search" placeholder="search titles, notes, and page text" value="${esc(state.search)}" data-testid="library-search" aria-label="search the library" />
      </div>
      ${state.notice ? `<div class="ei-status is-ok" data-testid="library-notice">${esc(state.notice)}</div>` : ''}
      ${state.panel === 'settings' ? renderSettings() : `${renderChips()}
        ${renderSelectionBar()}
        ${renderOpenItem()}
        ${renderList()}`}
      ${renderComposer()}
      ${renderMovePicker()}
      ${renderUndo()}
    </div>`;
    wire(mount);
    // G4: item detail rides the primitive in inline mode (same markup; no
    // backdrop element — Escape/back close it, focus traps within).
    const det = mount.querySelector<HTMLElement>('[data-testid="library-item-detail"]');
    if (det) {
      openSheet({
        key: 'library-detail',
        host: det,
        dismissOnBackdrop: false,
        onClose: () => {
          if (state.openId) {
            state.openId = null;
            render();
          }
        },
      });
    } else {
      syncSheet('library-detail', null);
    }
  }
  renderOverlay();
}

function renderOverlay(): void {
  let root = document.getElementById('ei-library-overlay');
  if (!root) {
    root = document.createElement('div');
    root.id = 'ei-library-overlay';
    document.body.appendChild(root);
  }
  const sh = state.share;
  if (!sh) {
    root.innerHTML = '';
    return;
  }
  const it = library().get(sh.item.id) ?? sh.item;
  if (sh.snack) {
    root.innerHTML = `<div class="ei-lib-snack" data-testid="share-snack">
      <span>Saved ${esc(it.domain)}</span>
      <button class="ei-chip is-ok" data-share-undo="1">Undo</button>
    </div>`;
  } else {
    const folder = library().folder(it.folderId);
    root.innerHTML = `<div class="ei-sheet-wrap" data-testid="share-sheet">
      <div class="ei-sheet ei-share-sheet">
        <div class="ei-card-head"><span class="ei-card-kicker">${sh.deduped ? 'already saved' : 'Saved'}</span><span class="ei-chip">${esc(folder?.name ?? 'General')}</span></div>
        <div class="ei-lib-row" data-testid="share-preview">
          <span class="ei-lib-tile" aria-hidden="true">${esc((it.domain || '?').slice(0, 1).toUpperCase())}</span>
          <div class="ei-lib-headtext">
            <span class="ei-lib-domain">${esc(it.domain)}</span>
            <span class="ei-lib-title">${esc(it.title ?? it.domain)}</span>
          </div>
        </div>
        <input id="share-take" class="ei-input" type="text" placeholder="optional take" value="${esc(it.ownerTake)}" data-testid="share-take" />
        <div class="ei-actions">
          <button class="ei-btn ei-btn-primary" data-share-done="1">Done</button>
          <button class="ei-btn" data-share-undo="1">Undo</button>
        </div>
      </div>
    </div>`;
  }
  root.querySelectorAll<HTMLButtonElement>('[data-share-done]').forEach((b) =>
    b.addEventListener('click', () => closeShare(true)),
  );
  root.querySelectorAll<HTMLButtonElement>('[data-share-undo]').forEach((b) =>
    b.addEventListener('click', () => undoShare()),
  );
  const takeInput = root.querySelector<HTMLInputElement>('#share-take');
  takeInput?.addEventListener('input', () => {
    if (!state.share) return;
    state.share.touched = true;
    library().setTake(state.share.item.id, takeInput.value);
  });
  // G4: share sheet rides the sheet primitive (backdrop/Escape/back close
  // into the same snack transition as timer auto-close; the snack itself
  // stays a timer toast, not a sheet). Rebind per render (wrap recreated).
  if (state.share && !state.share.snack) {
    const wrap = root.querySelector<HTMLElement>('.ei-sheet-wrap');
    if (wrap) {
      syncSheet('library-share', {
        host: wrap,
        dismissOnBackdrop: true,
        onClose: (reason) => {
          if (reason !== 'api') closeShare(false);
        },
      });
    }
  } else {
    syncSheet('library-share', null);
  }
}

function clearShareTimers(): void {
  const sh = state.share;
  if (!sh) return;
  window.clearTimeout(sh.timer);
  window.clearTimeout(sh.snackTimer);
}

function closeShare(returnNow: boolean): void {
  const sh = state.share;
  if (!sh) return;
  if (returnNow) {
    clearShareTimers();
    state.share = null;
    renderOverlay();
    void returnToSource();
    return;
  }
  // Auto-close: transition to the Undo snackbar, then return to source.
  window.clearTimeout(sh.timer);
  sh.snack = true;
  renderOverlay();
  sh.snackTimer = window.setTimeout(() => {
    if (state.share === sh) {
      state.share = null;
      renderOverlay();
      void returnToSource();
    }
  }, 5000);
}

function undoShare(): void {
  const sh = state.share;
  if (!sh) return;
  clearShareTimers();
  if (!sh.deduped) library().deleteItem(sh.item.id);
  state.share = null;
  state.notice = sh.deduped ? 'still saved' : 'removed from library';
  renderOverlay();
  render();
  void returnToSource();
}

function showShare(raw: string): void {
  const res = saveLink(raw, { source: 'share' });
  if (!res.ok || !res.item) {
    state.notice = `share not saved: ${res.reason ?? 'unknown'}`;
    render();
    return;
  }
  clearShareTimers();
  const sh: ShareState = {
    item: res.item,
    deduped: Boolean(res.deduped),
    touched: false,
    timer: 0,
    snack: false,
    snackTimer: 0,
  };
  state.share = sh;
  sh.timer = window.setTimeout(() => {
    // Untouched for ~3 s: auto-close into the Undo snackbar.
    if (state.share === sh && !sh.touched) closeShare(false);
  }, 5000);
  renderOverlay();
  render();
}

function startIntake(): void {
  if (intakeStarted) return;
  intakeStarted = true;
  onShare((text) => showShare(text));
  void consumePendingShare().then((text) => {
    if (text) showShare(text);
  });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void drainScheduledResults().then((n) => n && render());
    });
  }
}

/** Call once at app boot (main.ts), regardless of the active tab. */
export function initLibraryIntake(): void {
  startIntake();
}

function deleteWithUndo(id: string): void {
  const removed = library().deleteItem(id);
  if (!removed) return;
  if (state.undo) window.clearTimeout(state.undo.timer);
  state.selection.delete(id);
  state.notice = '';
  const timer = window.setTimeout(() => {
    if (state.undo?.item.id === removed.id) {
      state.undo = null;
      render();
    }
  }, 5000);
  state.undo = { item: removed, timer };
  render();
}

function wire(mount: HTMLElement): void {
  const on = (sel: string, fn: (b: HTMLButtonElement) => void) =>
    mount.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => b.addEventListener('click', () => fn(b)));

  on('[data-lib-search-toggle]', () => {
    state.searchOpen = !state.searchOpen;
    render();
    if (state.searchOpen) mount.querySelector<HTMLInputElement>('#lib-search')?.focus();
  });
  on('[data-lib-settings-toggle]', () => {
    state.panel = state.panel === 'settings' ? 'list' : 'settings';
    state.notice = '';
    render();
  });
  on('[data-lib-settings-close]', () => {
    state.panel = 'list';
    render();
  });
  on('[data-lib-folder]', (b) => {
    state.folderId = b.dataset.libFolder ?? 'all';
    render();
  });
  on('[data-lib-add-folder]', () => {
    const name = window.prompt('folder name');
    if (!name) return;
    const res = library().addFolder(name);
    state.notice = res.ok ? `folder ${res.folder.name} added` : res.reason;
    render();
  });
  on('[data-lib-composer-open]', () => {
    state.composerOpen = true;
    state.clipboardUrl = null;
    render();
    const input = mount.querySelector<HTMLInputElement>('#lib-url-input');
    input?.focus();
    if (navigator.clipboard?.readText) {
      navigator.clipboard
        .readText()
        .then((t) => {
          const p = parseLink(t);
          if (p.ok) {
            state.clipboardUrl = t.trim();
            render();
          }
        })
        .catch(() => undefined);
    }
  });
  on('[data-lib-composer-close]', () => {
    state.composerOpen = false;
    state.composerUrl = '';
    state.composerTake = '';
    state.clipboardUrl = null;
    render();
  });
  on('[data-lib-clipboard-save]', () => {
    if (!state.clipboardUrl) return;
    const res = saveLink(state.clipboardUrl, { take: state.composerTake, source: 'paste' });
    state.notice = res.ok
      ? res.deduped
        ? `already saved ${res.item?.domain ?? ''}`
        : `saved ${res.item?.domain ?? ''}`
      : `not saved: ${res.reason ?? 'invalid link'}`;
    if (res.ok) {
      state.composerOpen = false;
      state.composerUrl = '';
      state.composerTake = '';
      state.clipboardUrl = null;
    }
    render();
  });
  on('[data-lib-save-url]', () => {
    const input = mount.querySelector<HTMLInputElement>('#lib-url-input');
    const take = mount.querySelector<HTMLInputElement>('#lib-take-input');
    const raw = input?.value?.trim() ?? state.composerUrl;
    if (!raw) {
      state.notice = 'paste a link first';
      render();
      return;
    }
    const res = saveLink(raw, { take: take?.value ?? state.composerTake, source: 'paste' });
    state.notice = res.ok
      ? res.deduped
        ? `already saved ${res.item?.domain ?? ''}`
        : `saved ${res.item?.domain ?? ''}`
      : `not saved: ${res.reason ?? 'invalid link'}`;
    if (res.ok) {
      state.composerOpen = false;
      state.composerUrl = '';
      state.composerTake = '';
      state.clipboardUrl = null;
    }
    render();
  });
  on('[data-lib-delete]', (b) => deleteWithUndo(b.dataset.libDelete!));
  on('[data-lib-select]', (b) => {
    const id = b.dataset.libSelect!;
    if (state.selection.has(id)) state.selection.delete(id);
    else state.selection.add(id);
    render();
  });
  on('[data-lib-move]', (b) => {
    state.moveId = b.dataset.libMove!;
    render();
  });
  on('[data-lib-sel-move]', () => {
    state.moveId = '__selection__';
    render();
  });
  on('[data-lib-sel-delete]', () => {
    const ids = [...state.selection];
    for (const id of ids) library().deleteItem(id);
    state.selection.clear();
    render();
  });
  on('[data-lib-sel-clear]', () => {
    state.selection.clear();
    render();
  });
  on('[data-lib-ask]', () => {
    setAskWithSelection([...state.selection]);
    state.selection.clear();
    location.hash = '#/spark';
  });
  on('[data-lib-open-close]', () => {
    state.openId = null;
    render();
  });
  on('[data-lib-retry]', (b) => {
    const id = b.dataset.libRetry!;
    void (async () => {
      await fetchItem(id);
      render();
    })();
  });
  on('[data-lib-mark-metadata]', (b) => {
    const id = b.dataset.libMarkMetadata!;
    library().applyFetchOutcome(id, { status: 'metadata-only', attempts: 0 } as any);
    render();
  });
  on('[data-lib-move-to]', (b) => {
    const dest = b.dataset.libMoveTo!;
    if (state.moveId === '__selection__') {
      for (const id of state.selection) library().moveItem(id, dest);
      state.selection.clear();
    } else if (state.moveId) {
      library().moveItem(state.moveId, dest);
    }
    state.moveId = null;
    render();
  });
  on('[data-lib-move-cancel]', () => {
    state.moveId = null;
    render();
  });
  on('[data-lib-undo]', () => {
    if (!state.undo) return;
    window.clearTimeout(state.undo.timer);
    library().restoreItem(state.undo.item);
    state.undo = null;
    render();
  });
  on('[data-lib-tier-add]', () => {
    const domainEl = mount.querySelector<HTMLInputElement>('#lib-tier-new-domain');
    const valueEl = mount.querySelector<HTMLSelectElement>('#lib-tier-new-value');
    const d = domainEl?.value.trim().toLowerCase().replace(/^www\./, '') ?? '';
    if (!d) return;
    library().setTier(d, (valueEl?.value as Tier) ?? 'Unrated');
    state.notice = `tier set for ${d}`;
    render();
  });
  on('[data-lib-export]', () => {
    void (async () => {
      try {
        const exportedAt = new Date().toISOString();
        const text = exportLibrarySnapshot(library().stateSnapshot(), exportedAt);
        const path = `${LIBRARY_SNAPSHOT_DIR}/snapshot-${Date.parse(exportedAt)}.jsonl`;
        await EiWorkspace.writeText({ path, content: text });
        state.notice = `exported ${library().items().length} item(s) to ${path}`;
      } catch (err) {
        state.notice = `export failed: ${(err as Error).message}`;
      }
      render();
    })();
  });
  on('[data-lib-import]', () => {
    void (async () => {
      try {
        const listing = await EiWorkspace.list({ path: LIBRARY_SNAPSHOT_DIR });
        const files = listing.entries
          .filter((e) => !e.isDirectory && e.name.endsWith('.jsonl'))
          .map((e) => e.name)
          .sort((x, y) => (Number(x.match(/snapshot-(\d+)/)?.[1] ?? 0) || 0) - (Number(y.match(/snapshot-(\d+)/)?.[1] ?? 0) || 0));
        if (!files.length) {
          state.notice = 'no snapshot found in ei-home/library';
        } else {
          const path = `${LIBRARY_SNAPSHOT_DIR}/${files[files.length - 1]}`;
          const { text } = await EiWorkspace.readText({ path });
          const res = importLibrarySnapshot(text);
          if (!res.state) state.notice = `import refused: ${res.reason ?? 'no events'}`;
          else {
            library().replaceState(res.state);
            state.notice = res.ok
              ? `imported ${res.state.items.length} item(s) from ${path}`
              : `imported ${res.state.items.length} item(s); ${res.quarantined.length} line(s) quarantined`;
          }
        }
      } catch (err) {
        state.notice = `import failed: ${(err as Error).message}`;
      }
      render();
    })();
  });

  const search = mount.querySelector<HTMLInputElement>('#lib-search');
  search?.addEventListener('input', () => {
    state.search = search.value;
    state.searchOpen = true;
    render();
    mount.querySelector<HTMLInputElement>('#lib-search')?.focus();
  });

  mount.querySelectorAll<HTMLSelectElement>('[data-tier-domain]').forEach((sel) =>
    sel.addEventListener('change', () => {
      library().setTier(sel.dataset.tierDomain!, sel.value as Tier);
      render();
    }),
  );
  mount.querySelector<HTMLInputElement>('[data-lib-metadata]')?.addEventListener('change', (e) => {
    library().setMetadataOnly((e.target as HTMLInputElement).checked);
    render();
  });
  mount.querySelector<HTMLInputElement>('#lib-url-input')?.addEventListener('input', (e) => {
    state.composerUrl = (e.target as HTMLInputElement).value;
  });
  mount.querySelector<HTMLInputElement>('#lib-take-input')?.addEventListener('input', (e) => {
    state.composerTake = (e.target as HTMLInputElement).value;
  });

  // Swipe left delete, swipe right move, long-press select.
  mount.querySelectorAll<HTMLElement>('[data-lib-card]').forEach((card) => {
    const id = card.dataset.libCard!;
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let longTimer: number | null = null;
    const cancelLong = () => {
      if (longTimer !== null) window.clearTimeout(longTimer);
      longTimer = null;
    };
    card.addEventListener('pointerdown', (e) => {
      startX = e.clientX;
      startY = e.clientY;
      dragging = false;
      cancelLong();
      longTimer = window.setTimeout(() => {
        longTimer = null;
        if (state.selection.has(id)) state.selection.delete(id);
        else state.selection.add(id);
        render();
      }, 500);
    });
    card.addEventListener('pointermove', (e) => {
      if (!startX && !startY) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        dragging = true;
        cancelLong();
        card.style.transform = `translateX(${Math.max(-140, Math.min(140, dx))}px)`;
      }
    });
    const finish = (e: PointerEvent) => {
      cancelLong();
      if (!startX && !startY) return;
      const dx = e.clientX - startX;
      card.style.transform = '';
      startX = 0;
      startY = 0;
      if (!dragging) return;
      dragging = false;
      if (dx <= -60) deleteWithUndo(id);
      else if (dx >= 60) {
        state.moveId = id;
        render();
      }
    };
    card.addEventListener('pointerup', finish);
    card.addEventListener('pointercancel', () => {
      cancelLong();
      card.style.transform = '';
      startX = 0;
      startY = 0;
      dragging = false;
    });
  });
}

let libraryBound = false;

export function mountLibrary(): void {
  startIntake();
  // G3.4: additive freshness — background fetch completions (store writes)
  // re-render the list without waiting for visibility timers. Explicit
  // renders stay; subscription render only reads (no store mutation), so
  // it cannot loop.
  if (!libraryBound) {
    libraryBound = true;
    library().subscribe(() => {
      if (document.getElementById('ei-library')) render();
    });
  }
  render();
}
