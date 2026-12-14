import { AgentRun } from '../agent/runloop';
import { MockProvider } from '../agent/providers/mock';
import { TraceRecorder } from '../agent/traces';
import { MemoryWorkspace, type Workspace } from '../agent/workspace';
import { loadSession, saveSession } from '../agent/session';
import { MODE_POLICY } from '../agent/modes';
import type { Mode, RunState } from '../agent/types';

const workspace = new MemoryWorkspace('/workspace');
const traces = new TraceRecorder('unset');

let run: AgentRun | null = null;
let mode: Mode = 'build';
let busy = false;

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
           <button class="ei-btn" data-action="reject-plan">reject</button></div>`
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
             <button class="ei-btn ei-btn-primary" data-action="approve-write" data-id="${w.id}">approve &amp; apply</button>
             <button class="ei-btn" data-action="reject-write" data-id="${w.id}">reject</button>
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
    <div class="ei-composer">
      <textarea id="ei-task" rows="3" placeholder="ask ei to do something…">${escapeHtml(state?.task ?? '')}</textarea>
      <button class="ei-btn ei-btn-primary ei-run" data-action="run" ${busy ? 'disabled' : ''}>${busy ? 'running…' : 'run'}</button>
    </div>
    <div class="ei-chips-row">
      <span class="ei-chip">provider: mock</span>
      <span class="ei-chip">workspace: in-memory (E2)</span>
      <span class="ei-chip">traces: ${traces.enabled ? 'recording' : 'off (no consent)'}</span>
    </div>
    ${
      state
        ? `<div class="ei-status ${statusClass(state.phase)}" data-testid="status">${escapeHtml(state.statusLine)}</div>
           <div class="ei-messages">${state.messages
             .filter((m) => m.role === 'assistant')
             .map((m) => `<div class="ei-msg">${escapeHtml(m.text)}</div>`)
             .join('')}</div>
           ${renderPlan(state)}
           ${state.writes.map(renderWrite).join('')}
           ${state.mode === 'ask' ? '' : renderDod(state)}`
        : `<div class="ei-note">No run yet. Build mode with the offline mock provider proposes one file write, so you can approve or reject a real hunk diff.</div>`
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
}

async function act(action: string, id?: string): Promise<void> {
  if (busy) return;
  try {
    if (action === 'run') {
      const task = (document.getElementById('ei-task') as HTMLTextAreaElement | null)?.value?.trim();
      if (!task) return;
      busy = true;
      render();
      run = AgentRun.create(task, mode, {
        provider: new MockProvider(),
        workspace,
        traces,
        verify,
        persist: (s) => saveSession(s),
      });
      await run.start();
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
    lastSaved = run.state;
    render();
  } catch (err) {
    busy = false;
    const mount = document.getElementById('ei-spark');
    if (mount) {
      const note = document.createElement('div');
      note.className = 'ei-status is-err';
      note.textContent = err instanceof Error ? err.message : String(err);
      mount.prepend(note);
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

export function mountSpark(): void {
  if (!run && !lastSaved) restore();
  render();
}
