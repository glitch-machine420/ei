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
import { brain } from '../brain/instance';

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

/** Calm replacements for raw engine codes (05_MESSAGES targets). */
function calmError(msg: string): string {
  if (msg.includes('SECURITY_VIOLATION') || msg.includes('escapes') || msg.includes('traversal')) {
    return 'That change points outside your chosen folder, so it was stopped. Nothing was written.';
  }
  if (msg.includes('ENOKEY') || msg.includes('no key')) {
    return 'That provider has no key saved on this phone. Add one in Settings, or validate it again.';
  }
  if (msg.includes('BUDGET')) {
    return "Today's token cap is reached, so nothing was sent. You can raise the cap in Settings, or carry on tomorrow.";
  }
  return msg;
}

let budgetInfo: { dayTokens: number; dayCap: number } | null = null;
let budgetFetching = false;
let micNote: string | null = null;
const micIcon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';

function fmtTokens(n: number): string {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
}
function hhmmOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function runTimeOf(id: string): string {
  const m = /run-(\d{14})/.exec(id);
  if (!m) return '';
  const s = m[1];
  const utc = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)), Number(s.slice(8, 10)), Number(s.slice(10, 12)));
  return hhmmOf(new Date(utc));
}

let run: AgentRun | null = null;
let mode: Mode = 'build';
let busy = false;
let attachments: string[] = [];
let attachOpen = false;
let mentionedFolders: string[] = [];

function verify(ws: Workspace) {
  const files = ws.list();
  if (files.length === 0) return { ok: false, detail: 'No file exists after approval.' };
  return { ok: true, detail: `Machine check: ${files.length} file(s) present.` };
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

function renderPlan(state: RunState): string {
  if (!state.plan) return '';
  const steps = state.plan.steps.map((s) => `<li>${escapeHtml(s.text)}</li>`).join('');
  const actionable = state.phase === 'awaiting_plan';
  return `<section class="ei-card" data-testid="plan-card">
    <div class="ei-card-head"><span class="ei-card-kicker">plan · ${MODE_POLICY[state.mode].label}</span></div>
    <div class="ei-plan-title">${escapeHtml(state.plan.title)}</div>
    <p class="ei-plan-rationale">${escapeHtml(state.plan.rationale)}</p>
    <ol class="ei-steps">${steps}</ol>
    <div class="ei-risk"><span><b>Needs your approval</b> — today, everything "e"i proposes does. Nothing is written without your tap on the diff.</span></div>
    <div class="ei-skeptic"><span><b>skeptic reviewer</b> — an independent second look at each plan. <span class="ei-tag is-planned">planned</span></span></div>
    ${
      actionable
        ? `<div class="ei-actions"><button class="ei-btn ei-btn-ghost" data-action="reject-plan">reject</button><button class="ei-btn ei-btn-primary" data-action="approve-plan">approve plan</button></div>`
        : `<div class="ei-chip ${state.planStatus === 'approved' ? 'is-ok' : ''}">${state.planStatus === 'rejected' ? 'plan rejected' : 'plan approved'}</div>`
    }
  </section>`;
}

function diffPlain(w: RunState['writes'][number]): string {
  let adds = 0;
  let dels = 0;
  for (const h of w.diff.hunks) {
    for (const l of h.lines) {
      if (l.startsWith('+')) adds++;
      else if (l.startsWith('-')) dels++;
    }
  }
  if (w.diff.created) {
    return `Adds ${adds} line${adds === 1 ? '' : 's'} to a new file. Nothing is overwritten.`;
  }
  if (dels > 0 && adds === 0) return `Removes ${dels} line${dels === 1 ? '' : 's'} from this file.`;
  if (adds > 0 && dels === 0) return `Adds ${adds} line${adds === 1 ? '' : 's'} to this file.`;
  return `Changes ${adds + dels} lines in this file.`;
}

function renderWrite(w: RunState['writes'][number]): string {
  const hunkLabel = w.diff.created ? 'new file' : 'changed';
  const lines = w.diff.hunks
    .flatMap((h) => [
      `<div class="ei-hunk-head">@@ ${escapeHtml(w.diff.path)} · ${hunkLabel} @@</div>`,
      ...h.lines.map((l) => {
        const kind = l[0] === '+' ? 'add' : l[0] === '-' ? 'del' : 'ctx';
        const gutter = kind === 'add' ? '+' : kind === 'del' ? '−' : ' ';
        const body = kind === 'ctx' ? l : l.slice(1);
        return `<div class="ei-diff-line is-${kind}"><span class="ei-diff-gutter" aria-hidden="true">${gutter}</span><span>${escapeHtml(body)}</span></div>`;
      }),
    ])
    .join('');
  const actionable = w.status === 'proposed';
  return `<section class="ei-card" data-testid="write-card" data-write-id="${escapeHtml(w.id)}">
    <div class="ei-path" style="margin-top:0">${escapeHtml(w.diff.path)} <span class="ei-path-k">· ${hunkLabel}</span></div>
    <p class="ei-diff-plain">${escapeHtml(diffPlain(w))}</p>
    <div class="ei-diff">${lines}</div>
    ${
      actionable
        ? `<div class="ei-actions">
             <button class="ei-btn ei-btn-ghost" data-action="reject-write" data-id="${escapeHtml(w.id)}">reject</button>
             <button class="ei-btn ei-btn-primary" data-action="approve-write" data-id="${escapeHtml(w.id)}">approve &amp; apply</button>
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
        <span class="ei-dod-status">${i.status === 'unverified' || i.status === 'pending' ? 'not checked yet' : i.status}</span>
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
    const num = Number(c.id.replace(/^lib-/, '')) || 0;
    out += `<button class="ei-cite" data-cite-id="${escapeHtml(c.id)}" aria-label="saved page ${num}">${num ? `saved page ${num}` : escapeHtml(c.id)}</button>`;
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
    <b>No provider yet.</b> "e"i needs one to run anything. Add it in Settings — the key is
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


function feedRows(state: RunState | null): string {
  const rows: { ts: number; html: string }[] = [];
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const t0 = startOfToday.getTime();
  try {
    const items = library().items().filter((it) => it.addedAt >= t0);
    const folders = library().folders();
    for (const it of items.slice(0, 3)) {
      const fname = folders.find((f) => f.id === it.folderId)?.name ?? 'General';
      rows.push({
        ts: it.addedAt,
        html: `<span class="ei-feed-t">${hhmmOf(new Date(it.addedAt))}</span><span>saved <b>${escapeHtml(it.domain)}</b> to Library · <span class="ei-feed-u">${escapeHtml(fname)}</span></span>`,
      });
    }
  } catch {
    /* library unavailable: feed simply omits those rows */
  }
  try {
    const recs = brain().records().filter((r) => r.status === 'active' && Date.parse(r.createdAt) >= t0);
    const decisions = recs.filter((r) => r.kind === 'decision');
    const failures = recs.filter((r) => r.kind === 'failure');
    const mk = (list: typeof recs, noun: string) => {
      if (!list.length) return;
      const latest = Math.max(...list.map((r) => Date.parse(r.createdAt)));
      rows.push({
        ts: latest,
        html: `<span class="ei-feed-t">${hhmmOf(new Date(latest))}</span><span>recorded <b>${list.length} ${noun}</b> to memory — <span class="ei-feed-u">you confirmed ${list.length === 1 ? 'it' : 'them'}</span></span>`,
      });
    };
    mk(decisions, decisions.length === 1 ? 'decision' : 'decisions');
    mk(failures, failures.length === 1 ? 'failure' : 'failures');
  } catch {
    /* brain unavailable: omit */
  }
  if (state) {
    for (const w of state.writes) {
      if (w.status !== 'approved') continue;
      const ts = w.decidedAt ? Date.parse(w.decidedAt) || 0 : 0;
      if (ts < t0) continue;
      rows.push({
        ts,
        html: `<span class="ei-feed-t">${w.decidedAt ? hhmmOf(new Date(ts)) : runTimeOf(state.id)}</span><span>applied <b>${escapeHtml(w.diff.path)}</b> — <span class="ei-feed-u">you approved the diff</span></span>`,
      });
    }
  }
  rows.sort((a, b) => b.ts - a.ts);
  if (!rows.length) return '';
  return `<section class="ei-card" data-testid="activity-feed">
    <div class="ei-card-head"><span class="ei-card-kicker">what "e"i did today</span><span class="ei-tag is-new">new</span></div>
    <div class="ei-feed">${rows.map((r) => `<div class="ei-feed-row">${r.html}</div>`).join('')}</div>
  </section>`;
}

function budgetLine(): string {
  if (!budgetInfo) return '';
  const { dayTokens, dayCap } = budgetInfo;
  const pct = dayCap > 0 ? Math.min(100, Math.round((dayTokens / dayCap) * 100)) : 9;
  return `<div class="ei-budget-line" data-testid="budget-line">
    <span>today ${fmtTokens(dayTokens)} tokens · cap ${dayCap > 0 ? fmtTokens(dayCap) : 'unlimited'}</span>
    <span class="ei-budget-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
    <button class="ei-budget-change" data-open-budget="1">change cap</button>
  </div>`;
}

function railNode(
  cls: string,
  step: string,
  time: string,
  extra: string,
  inner: string,
): string {
  return `<div class="ei-rnode ${cls}">
    <span class="ei-ndot" aria-hidden="true"></span>
    <div class="ei-rstep">${step}${time ? ` <span class="ei-rstep-time">· ${time}</span>` : ''}${extra}</div>
    ${inner}
  </div>`;
}

function renderRail(state: RunState): string {
  const pending = state.writes.filter((w) => w.status === 'proposed').length;
  const runTime = runTimeOf(state.id);
  const chipText =
    state.phase === 'blocked'
      ? 'That change was stopped before anything was written.'
      : pending > 0
        ? `${pending} change${pending === 1 ? '' : 's'} awaiting review — nothing applied yet`
        : state.statusLine;
  const chipCls = state.phase === 'done' ? 'ei-run-state is-ok' : 'ei-run-state';
  const head = `<div class="ei-run-head">
      <span class="ei-run-id">run · ${MODE_POLICY[state.mode].label} · ${runTime}</span>
      <span class="ei-header-spacer"></span>
      <span class="${chipCls}" data-testid="status">${escapeHtml(calmError(chipText))}</span>
    </div>`;

  const cleanTask = state.task.split('\n\n[library scope:')[0].trim();
  const nodes: string[] = [];
  nodes.push(
    railNode(
      'is-done',
      'asked',
      runTime,
      '',
      cleanTask
        ? `<p class="ei-rquote">"${escapeHtml(cleanTask)}"</p>`
        : `<p class="ei-rquote">an earlier ask — its text is not saved</p>`,
    ),
  );
  const answers = state.messages.filter((m) => m.role === 'assistant');
  if (answers.length) {
    nodes.push(
      railNode(
        state.phase === 'running' && !state.plan ? 'is-active' : 'is-done',
        'answered',
        '',
        '',
        answers.map((m) => renderAssistant(m.text)).join(''),
      ),
    );
  }
  if (state.plan) {
    const approvedAt =
      run?.events.find((e) => e.type === 'plan-approved')?.at ?? '';
    const atTime = approvedAt ? hhmmOf(new Date(Date.parse(approvedAt))) : runTime;
    const cls =
      state.phase === 'awaiting_plan'
        ? 'is-active'
        : state.planStatus === 'approved'
          ? 'is-done'
          : 'is-pend';
    const tag =
      state.planStatus === 'approved'
        ? `<span class="ei-approved-tag">you approved${atTime ? ` · ${atTime}` : ''}</span>`
        : '';
    nodes.push(railNode(cls, 'planned', cls === 'is-active' ? '' : runTime, tag, renderPlan(state)));
  }
  if (state.writes.length) {
    const cls =
      pending > 0 ? 'is-active' : state.phase === 'rejected' || state.phase === 'blocked' ? 'is-pend' : 'is-done';
    nodes.push(
      railNode(
        cls,
        'write gate',
        '',
        '',
        state.writes.map(renderWrite).join(''),
      ).replace('write gate', `write gate <span class="ei-rstep-time">· ${pending} of ${state.writes.length}</span>`),
    );
  }
  if (state.mode !== 'ask') {
    nodes.push(
      railNode(state.phase === 'done' ? 'is-done' : 'is-pend', 'verified', '', '', renderDod(state)),
    );
  }
  return `${head}<div class="ei-rail">${nodes.join('')}</div>`;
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

  const cleanStoredTask = (state?.task ?? '').split('\n\n[library scope:')[0];
  mount.innerHTML = `<div class="ei-spark">
    ${feedRows(state)}
    <div>
      <div class="ei-seg-group" role="group" aria-label="mode">${modeButtons}</div>
      <p class="ei-mode-desc">${MODE_POLICY[mode].description}</p>
    </div>
    ${budgetLine()}
    ${providerHint()}
    <div class="ei-composer">
      <div class="ei-composer-tools">
        <button class="ei-chip" data-open-attach="1" data-testid="attach-from-library">Attach from Library</button>
      </div>
      ${renderAttachments()}
      <textarea id="ei-task" rows="3" placeholder="ask "e"i to do something… (@Folder scopes the library)">${escapeHtml(cleanStoredTask)}</textarea>
      ${micNote ? `<div class="ei-note" data-testid="mic-note">${escapeHtml(micNote)}</div>` : ''}
      <div class="ei-composer-foot">
        <button class="ei-icon-btn ei-mic-btn" data-action="mic" aria-label="voice input" data-testid="mic-button">${micIcon}</button>
        <span class="ei-header-spacer"></span>
        <button class="ei-btn ei-btn-primary ei-btn-lg ei-run" data-action="run" ${busy ? 'disabled' : ''}>${busy ? 'running…' : 'run'}</button>
      </div>
    </div>
    ${advancedVisible() ? `<div class="ei-chips-row">
      <span class="ei-chip">${EI_DEBUG ? 'provider: mock (demo)' : 'provider: none yet'}</span>
      <span class="ei-chip">workspace: ${nativeRootLabel ? 'native root' : 'demo workspace'}</span>
      <span class="ei-chip">traces: ${traces.enabled ? 'recording' : 'off (no consent)'}</span>
      <span class="ei-chip">library: local</span>
    </div>` : ''}
    ${runError ? `<div class="ei-status is-err" data-testid="spark-error">${escapeHtml(calmError(runError))}</div>` : ''}
    ${
      state
        ? renderRail(state)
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
    b.addEventListener('click', () => {
      if (b.dataset.action === 'mic') {
        micNote = "Voice input isn't available in this build yet.";
        render();
        return;
      }
      void act(b.dataset.action!, b.dataset.id);
    }),
  );
  mount.querySelectorAll<HTMLButtonElement>('[data-open-budget]').forEach((b) =>
    b.addEventListener('click', () => openSettings()),
  );
  if (!budgetInfo && !budgetFetching) {
    budgetFetching = true;
    void governor
      .check()
      .then((v) => {
        budgetInfo = { dayTokens: v.dayTokens, dayCap: v.dayCap };
      })
      .catch(() => {
        budgetInfo = null;
      })
      .finally(() => {
        budgetFetching = false;
        if (document.getElementById('ei-spark')) render();
      });
  }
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
          firstRunNotice = `${verdict.reason} Raise the cap in Settings, or carry on tomorrow. Nothing was sent.`;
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
      budgetInfo = null;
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
