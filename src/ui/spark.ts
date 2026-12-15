import { AgentRun } from '../agent/runloop';
import { MockProvider } from '../agent/providers/mock';
import { EI_DEBUG } from '../core/debug';
import { esc as escapeHtml } from '../core/escape';
import { advancedVisible } from '../core/prefs';
import { activeProvider, loadProviders } from '../agent/providers/store';
import { RealProvider } from '../agent/providers/real';
import { BudgetGovernor } from '../agent/providers/budget';
import { openSettings } from './settings';
import { EiWorkspace, assertWorkspaceRelative } from '../workspace/native';
import { TraceRecorder } from '../agent/traces';
import { MemoryWorkspace, diffAgainstSeed, type Workspace } from '../agent/workspace';
import { loadSession, saveSession } from '../agent/session';
import { MODE_POLICY } from '../agent/modes';
import type { Mode, RunState } from '../agent/types';
import { library } from '../library/runtime';
import { runLibrarySearch } from '../library/tools';
import { citationChips } from '../library/citations';
import {
  attachmentChips,
  buildScopedTask,
  getAttachedFromLibrary,
  parseFolderMentions,
  setAttachedFromLibrary,
  takeAskWithSelection,
} from '../library/composer';
import { openLibraryItem } from './library';

/**
 * V2 (D-042): the mock brain exists only in twin/debug builds. Release builds
 * must never contain it (release-mock gate test scans the bundle). With no
 * provider configured, runs show an honest first-run state and send nothing.
 * V3 fills the release branch with the real provider adapter.
 */
const governor = new BudgetGovernor();

export function createRunProvider(): import('../agent/providers/provider').ProviderAdapter | null {
  if (EI_DEBUG) {
    // Twin demo: configured real provider wins; otherwise the labelled mock.
    const rec = activeProvider(loadProviders());
    if (rec && rec.defaultModel) {
      return new RealProvider({
        kind: rec.kind,
        baseUrl: rec.baseUrl,
        keyRef: rec.keyRef,
        model: rec.defaultModel,
        budget: governor,
      });
    }
    return new MockProvider();
  }
  const rec = activeProvider(loadProviders());
  if (!rec || !rec.defaultModel) return null;
  return new RealProvider({
    kind: rec.kind,
    baseUrl: rec.baseUrl,
    keyRef: rec.keyRef,
    model: rec.defaultModel,
    budget: governor,
  });
}

/**
 * V3b: runs execute against a snapshot of the native workspace root, then
 * approved/changed files flush back so they appear in Files. (The agent
 * Workspace interface is synchronous; the native layer is async, so the run
 * works on a preloaded copy and flushes diffs — reads during a run see the
 * snapshot as of run start.)
 */
let nativeSeed = new Map<string, string>();
let nativeRootLabel: string | null = null;

async function preloadNativeWorkspace(): Promise<void> {
  // G1 item 2: ALWAYS start from a fresh workspace for this run. A reused
  // singleton let files from an earlier root-less run flush into a later
  // run's native root (cross-session pollution, blueprint finding 1).
  nativeSeed = new Map();
  nativeRootLabel = null;
  workspace = new MemoryWorkspace('/workspace');
  try {
    const root = await EiWorkspace.getRoot();
    if (!root.selected) return;
    const res = await EiWorkspace.list({ path: '' });
    const seed: Record<string, string> = {};
    let budget = 256 * 1024;
    for (const entry of res.entries) {
      if (entry.isDirectory) continue;
      if (budget <= 0) break;
      const rel = assertWorkspaceRelative(entry.name);
      try {
        const read = await EiWorkspace.readText({ path: rel });
        if (read.text.length > budget) continue;
        budget -= read.text.length;
        seed[rel] = read.text;
      } catch {
        /* unreadable file: skip honestly */
      }
    }
    workspace = new MemoryWorkspace('/workspace', seed);
    nativeSeed = new Map(Object.entries(seed));
    nativeRootLabel = root.name ?? 'root';
  } catch {
    /* no native root (fresh install): memory-only run, labelled as such */
  }
}

async function flushNativeWorkspace(): Promise<void> {
  if (!nativeRootLabel) return;
  const { writes, deletes } = diffAgainstSeed(workspace.snapshot(), nativeSeed);
  for (const { path, content } of writes) {
    try {
      await EiWorkspace.writeText({ path: assertWorkspaceRelative(path), content });
      nativeSeed.set(path, content);
    } catch {
      /* leave in memory; next act retries the flush */
    }
  }
  for (const rel of deletes) {
    try {
      await EiWorkspace.delete({ path: assertWorkspaceRelative(rel) });
      nativeSeed.delete(rel);
    } catch {
      /* ignore */
    }
  }
}

let firstRunNotice: string | null = null;
/** G1 item 6: run errors live in render state (survive re-render), not ad-hoc DOM. */
let runError: string | null = null;

let workspace = new MemoryWorkspace('/workspace');
const traces = new TraceRecorder('unset');

let run: AgentRun | null = null;
let mode: Mode = 'build';
let busy = false;
let attachments: string[] = [];
let attachOpen = false;
let mentionedFolders: string[] = [];

function verify(ws: Workspace) {
  const files = ws.list();
  if (files.length === 0) return { ok: false, detail: 'No file exists after approval.' };
  return { ok: true, detail: `Machine check: ${files.length} file(s) present (${files.join(', ')}).` };
}

function restore(): void {
  const saved = loadSession();
  if (!saved) return;
  // A restored run is display-only: the in-memory workspace and gate that
  // produced it are gone, so no approval can be replayed onto fresh state.
  run = null;
  lastSaved = saved;
}

let lastSaved: RunState | null = null;

function currentState(): RunState | null {
  return run?.state ?? lastSaved;
}

function statusClass(phase: string): string {
  if (phase === 'done' || phase === 'rejected') return 'is-muted';
  if (phase === 'awaiting_plan' || phase === 'awaiting_write') return 'is-wait';
  return '';
}

function renderPlan(state: RunState): string {
  if (!state.plan) return '';
  const steps = state.plan.steps.map((s) => `<li>${escapeHtml(s.text)}</li>`).join('');
  const actionable = state.phase === 'awaiting_plan';
  return `<section class="ei-card ei-plan" data-testid="plan-card">
    <div class="ei-card-head"><span class="ei-card-kicker">plan</span><span class="ei-chip">${MODE_POLICY[state.mode].label}</span></div>
    <h2>${escapeHtml(state.plan.title)}</h2>
    <p class="ei-muted">${escapeHtml(state.plan.rationale)}</p>
    <ol class="ei-steps">${steps}</ol>
    ${
      actionable
        ? `<div class="ei-actions"><button class="ei-btn ei-btn-primary" data-action="approve-plan">approve plan</button>
           <button class="ei-btn ei-btn-ghost" data-action="reject-plan">reject</button></div>`
        : `<div class="ei-chip">${state.planStatus === 'rejected' ? 'plan rejected' : 'plan approved'}</div>`
    }
  </section>`;
}

function renderWrite(w: RunState['writes'][number]): string {
  const lines = w.diff.hunks
    .flatMap((h) => [
      `<div class="ei-hunk-head">@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@</div>`,
      ...h.lines.map((l) => {
        const kind = l[0] === '+' ? 'add' : l[0] === '-' ? 'del' : 'ctx';
        return `<div class="ei-diff-line is-${kind}">${escapeHtml(l)}</div>`;
      }),
    ])
    .join('');
  const actionable = w.status === 'proposed';
  return `<section class="ei-card ei-write" data-testid="write-card" data-write-id="${w.id}">
    <div class="ei-card-head">
      <span class="ei-card-kicker">${w.diff.created ? 'new file' : 'write gate'}</span>
      <span class="ei-mono">${escapeHtml(w.diff.path)}</span>
    </div>
    <div class="ei-diff">${lines}</div>
    ${
      actionable
        ? `<div class="ei-actions">
             <button class="ei-btn ei-btn-primary" data-action="approve-write" data-id="${escapeHtml(w.id)}">approve &amp; apply</button>
             <button class="ei-btn ei-btn-ghost" data-action="reject-write" data-id="${escapeHtml(w.id)}">reject</button>
           </div>`
        : `<div class="ei-chip ${w.status === 'approved' ? 'is-ok' : ''}">${w.status}</div>`
    }
  </section>`;
}

function renderDod(state: RunState): string {
  const items = state.dod
    .map(
      (i) => `<li class="ei-dod-item is-${i.status}" data-check="${i.id}">
        <span class="ei-dod-dot" aria-hidden="true"></span>
        <span class="ei-dod-label">${escapeHtml(i.label)}</span>
        <span class="ei-dod-status">${i.status}</span>
        ${i.detail ? `<span class="ei-dod-detail">${escapeHtml(i.detail)}</span>` : ''}
      </li>`,
    )
    .join('');
  return `<section class="ei-card" data-testid="dod">
    <div class="ei-card-head"><span class="ei-card-kicker">definition of done</span></div>
    <ul class="ei-dod">${items}</ul>
  </section>`;
}

function renderAssistant(text: string): string {
  const chips = citationChips(text);
  if (!chips.length) return `<div class="ei-msg">${escapeHtml(text)}</div>`;
  let out = '';
  let at = 0;
  for (const c of chips) {
    out += escapeHtml(text.slice(at, c.start));
    out += `<button class="ei-cite" data-cite-id="${escapeHtml(c.id)}">${escapeHtml(c.id)}</button>`;
    at = c.end;
  }
  out += escapeHtml(text.slice(at));
  return `<div class="ei-msg">${out}</div>`;
}


/** G7 item 4: one-time hint — only while zero providers are configured;
 * adding a provider (key) removes it permanently. */
function providerHint(): string {
  if (loadProviders().length > 0) return '';
  return `<div class="ei-note" data-testid="provider-hint">
    <b>No provider yet.</b> ei needs one to run anything. Add it in Settings — the key is
    typed here on the phone and stored in Android Keystore, never sent anywhere else.
    <div class="ei-actions"><button class="ei-btn ei-btn-primary" data-hint-open-settings="1">add a provider</button></div>
  </div>`;
}

function renderAttachments(): string {
  const items = library().items();
  const chips = attachmentChips(items, attachments);
  const folders = mentionedFolders.map((id) => library().folder(id)?.name ?? id);
  const picker = attachOpen
    ? `<div class="ei-attach-picker" data-testid="attach-picker">
        <div class="ei-card-head"><span class="ei-card-kicker">attach from library</span><button class="ei-chip" data-close-attach="1">close</button></div>
        ${
          items.length
            ? items
                .map(
                  (it) => `<label class="ei-attach-row">
                    <input type="checkbox" data-attach-id="${escapeHtml(it.id)}" ${attachments.includes(it.id) ? 'checked' : ''} />
                    <span>${escapeHtml(it.title ?? it.domain)} <span class="ei-muted">${escapeHtml(it.domain)}</span></span>
                  </label>`,
                )
                .join('')
            : '<div class="ei-note">The library is empty. Share a link or save one from the Library tab first.</div>'
        }
      </div>`
    : '';
  return `<div class="ei-attach-bar" data-testid="composer-scope">
    <span class="ei-chip is-ok" data-scope-chip="1" ${folders.length ? '' : 'hidden'}>@${escapeHtml(folders.join(' @'))}</span>
    ${chips.map((c) => `<span class="ei-chip" data-attached-id="${escapeHtml(c.id)}">${escapeHtml(c.label)} <button class="ei-chip-x" data-remove-attach="${escapeHtml(c.id)}">×</button></span>`).join('')}
    ${picker}
  </div>`;
}

function render(): void {
  const mount = document.getElementById('ei-spark');
  if (!mount) return;
  const state = currentState();
  const modeButtons = (Object.keys(MODE_POLICY) as Mode[])
    .map(
      (m) =>
        `<button class="ei-seg ${m === mode ? 'is-active' : ''}" data-mode="${m}">${MODE_POLICY[m].label}</button>`,
    )
    .join('');

  mount.innerHTML = `<div class="ei-spark">
    <div class="ei-seg-group" role="group" aria-label="mode">${modeButtons}</div>
    <p class="ei-mode-desc">${MODE_POLICY[mode].description}</p>
    ${providerHint()}
    <div class="ei-composer">
      <div class="ei-composer-tools">
        <button class="ei-chip" data-open-attach="1" data-testid="attach-from-library">Attach from Library</button>
      </div>
      ${renderAttachments()}
      <textarea id="ei-task" rows="3" placeholder="ask ei to do something… (@Folder scopes the library)">${escapeHtml(state?.task ?? '')}</textarea>
      <button class="ei-btn ei-btn-primary ei-btn-lg ei-run" data-action="run" ${busy ? 'disabled' : ''}>${busy ? 'running…' : 'run'}</button>
    </div>
    ${advancedVisible() ? `<div class="ei-chips-row">
      <span class="ei-chip">${EI_DEBUG ? 'provider: mock (demo)' : 'provider: none yet'}</span>
      <span class="ei-chip">workspace: ${nativeRootLabel ? 'native root' : 'demo workspace'}</span>
      <span class="ei-chip">traces: ${traces.enabled ? 'recording' : 'off (no consent)'}</span>
      <span class="ei-chip">library: local</span>
    </div>` : ''}
    ${runError ? `<div class="ei-status is-err" data-testid="spark-error">${escapeHtml(runError)}</div>` : ''}
    ${
      state
        ? `<div class="ei-status ${statusClass(state.phase)}" data-testid="status">${escapeHtml(state.statusLine)}</div>
           <div class="ei-messages">${state.messages
             .filter((m) => m.role === 'assistant')
             .map((m) => renderAssistant(m.text))
             .join('')}</div>
           ${renderPlan(state)}
           ${state.writes.map(renderWrite).join('')}
           ${state.mode === 'ask' ? '' : renderDod(state)}`
        : firstRunNotice
          ? `<div class="ei-note" data-testid="first-run-note">${escapeHtml(firstRunNotice)}</div>`
          : EI_DEBUG
            ? `<div class="ei-note">No run yet. Build mode with the offline mock provider proposes one file write, so you can approve or reject a real hunk diff.</div>`
            : `<div class="ei-note">No run yet. Add a provider in Settings → Providers to start — nothing is sent until you do.</div>`
    }
  </div>`;

  mount.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.dataset.mode as Mode;
      render();
    }),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
    b.addEventListener('click', () => void act(b.dataset.action!, b.dataset.id)),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-hint-open-settings]').forEach((b) =>
    b.addEventListener('click', () => openSettings()),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-open-attach]').forEach((b) =>
    b.addEventListener('click', () => {
      attachOpen = !attachOpen;
      render();
    }),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-close-attach]').forEach((b) =>
    b.addEventListener('click', () => {
      attachOpen = false;
      render();
    }),
  );
  mount.querySelectorAll<HTMLInputElement>('[data-attach-id]').forEach((cb) =>
    cb.addEventListener('change', () => {
      const id = cb.dataset.attachId!;
      if (cb.checked) attachments = [...new Set([...attachments, id])];
      else attachments = attachments.filter((x) => x !== id);
      setAttachedFromLibrary(attachments);
      render();
    }),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-remove-attach]').forEach((b) =>
    b.addEventListener('click', () => {
      attachments = attachments.filter((x) => x !== b.dataset.removeAttach);
      setAttachedFromLibrary(attachments);
      render();
    }),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-cite-id]').forEach((b) =>
    b.addEventListener('click', () => {
      openLibraryItem(b.dataset.citeId!);
      location.hash = '#/library';
    }),
  );
  const taskEl = mount.querySelector<HTMLTextAreaElement>('#ei-task');
  taskEl?.addEventListener('input', () => {
    const found = parseFolderMentions(taskEl.value, library().folders()).mentioned.map((f) => f.id);
    if (found.join(',') !== mentionedFolders.join(',')) {
      mentionedFolders = found;
      // Update only the scope strip so typing keeps focus.
      const scope = mount.querySelector('[data-testid="composer-scope"]');
      const folderChip = scope?.querySelector<HTMLElement>('[data-scope-chip]');
      if (folderChip) {
        folderChip.textContent = found.length ? `@${found.map((id) => library().folder(id)?.name ?? id).join(' @')}` : '';
        folderChip.hidden = found.length === 0;
      }
    }
  });
}

async function act(action: string, id?: string): Promise<void> {
  if (busy) return;
  try {
    if (action === 'run') {
      const rawTask = (document.getElementById('ei-task') as HTMLTextAreaElement | null)?.value?.trim();
      if (!rawTask) return;
      const scoped = parseFolderMentions(rawTask, library().folders()).mentioned.map((f) => f.id);
      const task = buildScopedTask(rawTask, { folderIds: scoped, attachedIds: attachments });
      const provider = createRunProvider();
      if (!provider) {
        firstRunNotice =
          'No provider configured yet. Add one in Settings → Providers — your key stays on this phone. Nothing was sent.';
        render();
        return;
      }
      firstRunNotice = null;
      runError = null;
      if (provider instanceof RealProvider) {
        const verdict = await governor.check();
        if (!verdict.ok) {
          firstRunNotice = `Budget reached: ${verdict.reason}. Raise the cap in Settings → Providers or wait for tomorrow. Nothing was sent.`;
          render();
          return;
        }
      }
      await preloadNativeWorkspace();
      busy = true;
      render();
      run = AgentRun.create(task, mode, {
        provider,
        workspace,
        traces,
        verify,
        persist: (s) => saveSession(s),
        librarySearch: (input) =>
          runLibrarySearch(input, {
            items: () => library().items(),
            folders: () => library().folders(),
          }),
      });
      await run.start();
      await flushNativeWorkspace();
      lastSaved = run.state;
      busy = false;
      render();
      return;
    }
    if (!run) return;
    if (action === 'approve-plan') run.approvePlan();
    if (action === 'reject-plan') run.rejectPlan();
    if (action === 'approve-write' && id) run.approveWrite(id);
    if (action === 'reject-write' && id) run.rejectWrite(id);
    await flushNativeWorkspace();
    lastSaved = run.state;
    render();
  } catch (err) {
    busy = false;
    runError = err instanceof Error ? err.message : String(err);
    render();
  }
}

// escapeHtml is the shared core escaper (G1 item 1). Local copies are banned
// by scripts/check-escape.mjs; the alias keeps existing call sites untouched.

export function mountSpark(): void {
  const ask = takeAskWithSelection();
  if (ask) {
    attachments = ask.ids;
    setAttachedFromLibrary(attachments);
  } else {
    attachments = getAttachedFromLibrary();
  }
  if (!run && !lastSaved) restore();
  render();
}
