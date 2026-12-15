import { EiKeys } from '../agent/providers/keys';
import {
  defaultBaseFor,
  isSupported,
  modelCapabilities,
  PROVIDER_KINDS,
  showsMicrophone,
  type ProviderKind,
} from '../agent/providers/registry';
import {
  activeProvider,
  cacheAgeMs,
  cachedModels,
  clearCachedModels,
  loadProviders,
  newProviderId,
  putCachedModels,
  saveProviders,
  setActiveProviderId,
  subscribeProviders,
  type ProviderRecord,
} from '../agent/providers/store';
import { validateProvider } from '../agent/providers/validate';
import { EI_DEBUG } from '../core/debug';
import { esc } from '../core/escape';
import { stampLine } from '../stamp';
import { advancedVisible, setAdvancedVisible } from '../core/prefs';
import { THEME_IDS, currentTheme, setTheme, type ThemeId } from '../core/prefs';
import { closeSheet, openSheet, sheetOpen } from '../core/sheet';
import { brain as brainStore } from '../brain/instance';
import {
  brainUi,
  exportBrainSnapshot,
  importLatestSnapshot,
  renderBrain,
  renderBrainDelete,
  renderBrainRecord,
  setBrainConsentFromUi,
} from './brain';

type View =
  | 'list'
  | 'add'
  | 'brain'
  | { detail: string }
  | { confirmDelete: string }
  | { brainRecord: string }
  | { brainDelete: string };

interface State {
  providers: ProviderRecord[];
  view: View;
  keyLast4: Record<string, string>;
  models: Record<string, { id: string; label?: string }[]>;
  search: string;
  busy: boolean;
  notice: string;
  /** The last validation result per provider, as shown to the owner. */
  verdict: Record<string, { text: string; ok: boolean; raw: string }>;
  form: { kind: ProviderKind; name: string; baseUrl: string; presetLabel: string };
  dayCap: number | null;
  presetsExpanded: boolean;
}

const state: State = {
  providers: [],
  view: 'list',
  keyLast4: {},
  models: {},
  search: '',
  busy: false,
  notice: '',
  verdict: {},
  form: { kind: 'openai', name: '', baseUrl: '', presetLabel: '' },
  dayCap: null,
  presetsExpanded: false,
};

function refreshProviders(): void {
  state.providers = loadProviders();
}

function provider(id: string): ProviderRecord | undefined {
  return state.providers.find((p) => p.id === id);
}

function root(): HTMLElement {
  let el = document.getElementById('ei-settings');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ei-settings';
    el.className = 'ei-settings-wrap';
    document.body.appendChild(el);
  }
  return el;
}

interface PresetChip {
  label: string;
  kind: ProviderKind;
  name: string;
  base: string;
}

const PRESETS: PresetChip[] = [
  { label: 'Mistral', kind: 'custom', name: 'Mistral', base: 'https://api.mistral.ai/v1' },
  { label: 'OpenAI', kind: 'openai', name: 'OpenAI', base: '' },
  { label: 'Anthropic', kind: 'anthropic', name: 'Anthropic', base: '' },
  { label: 'Gemini', kind: 'gemini', name: 'Gemini', base: '' },
  { label: 'OpenRouter', kind: 'openrouter', name: 'OpenRouter', base: '' },
  { label: 'xAI Grok', kind: 'custom', name: 'xAI Grok', base: 'https://api.x.ai/v1' },
  { label: 'DeepSeek', kind: 'custom', name: 'DeepSeek', base: 'https://api.deepseek.com/v1' },
  { label: 'Groq', kind: 'custom', name: 'Groq', base: 'https://api.groq.com/openai/v1' },
  { label: 'Together', kind: 'custom', name: 'Together', base: 'https://api.together.xyz/v1' },
  { label: 'Fireworks', kind: 'custom', name: 'Fireworks', base: 'https://api.fireworks.ai/inference/v1' },
  { label: 'Perplexity', kind: 'custom', name: 'Perplexity', base: 'https://api.perplexity.ai' },
  { label: 'Cohere', kind: 'custom', name: 'Cohere', base: 'https://api.cohere.ai/compatibility/v1' },
  { label: 'Cerebras', kind: 'custom', name: 'Cerebras', base: 'https://api.cerebras.ai/v1' },
];

const THEME_GRADIENTS: Record<string, string> = {
  obsidian: 'linear-gradient(135deg,#0e0e10 50%,#ecd9a0 50%)',
  manuscript: 'linear-gradient(135deg,#f6f1e6 50%,#c9a349 50%)',
  juniper: 'linear-gradient(135deg,#0c130f 50%,#cfe3a8 50%)',
};

function badge(cap: 'text' | 'image' | 'stt', source: string): string {
  const supported = isSupported(source as 'api' | 'table' | 'unknown');
  return `<span class="ei-cap ${supported ? 'is-on' : 'is-off'}" title="source: ${esc(source)}">${cap}${supported ? '' : ' · unknown'}</span>`;
}

function renderList(): string {
  const rows = state.providers
    .map((p) => {
      const active = activeProvider(state.providers)?.id === p.id;
      const last4 = state.keyLast4[p.id];
      const caps = modelCapabilities(p.kind, p.defaultModel);
      const family = p.kind === 'custom' ? 'custom openai-compatible' : 'preset';
      const modelBit = p.defaultModel ?? (p.lastValidationState === 'valid' ? 'no model picked' : 'not validated');
      return `<li class="ei-provider" data-provider="${esc(p.id)}">
        <button class="ei-provider-main" data-open="${esc(p.id)}">
          <span class="ei-provider-name">${esc(p.name)}${active ? ' <span class="ei-chip is-ok">active</span>' : ''}</span>
          <span class="ei-provider-meta">${family} · ${last4 ? `saved ····${esc(last4)}` : 'no key'} · ${esc(modelBit)}</span>
          <span class="ei-caps">${badge('text', caps.text)}${badge('image', caps.image)}${badge('stt', caps.stt)}</span>
        </button>
        ${active ? '' : `<button class="ei-chip" data-activate="${esc(p.id)}">use</button>`}
      </li>`;
    })
    .join('');
  const adv = advancedVisible();
  return `<div class="ei-card-head"><span class="ei-card-kicker">providers</span><span class="ei-mono">${state.providers.length}</span></div>
    ${state.notice ? `<div class="ei-status is-ok" data-testid="settings-notice">${esc(state.notice)}</div>` : ''}
    ${state.providers.length === 0
      ? `<div class="ei-note">No providers yet. Add one and paste its key — the key is typed here on the phone and stored in Android Keystore, never sent back to the app.</div>`
      : `<ul class="ei-files" data-testid="provider-list">${rows}</ul>`}
    <section class="ei-card" data-testid="budget-card">
      <div class="ei-card-head"><span class="ei-card-kicker">daily token cap</span><span class="ei-tag is-new">new</span></div>
      <div class="ei-set-row" style="margin-top:12px">
        <span class="ei-set-lbl">Global daily cap<small>0 = unlimited · checked before anything is sent</small></span>
        <input id="ei-daily-cap" class="ei-input ei-cap-input" type="number" inputmode="numeric" min="0" step="1000" aria-label="global daily token cap" value="${state.dayCap ?? 0}" data-testid="daily-cap-input" />
      </div>
      <p class="ei-note" style="margin-top:10px">Per-provider caps live on each provider's page. When a cap is reached, nothing is sent and you'll be told calmly.</p>
    </section>
    <section class="ei-card">
      <div class="ei-card-head"><span class="ei-card-kicker">appearance</span></div>
      <div class="ei-theme-swatches" data-testid="theme-swatches" style="margin-top:12px">
        ${THEME_IDS.map((id) => `<button class="ei-theme-swatch ${currentTheme() === id ? 'is-active' : ''}" data-theme-set="${id}" aria-label="${id}" title="${id}" style="background:${THEME_GRADIENTS[id] ?? 'transparent'}"></button>`).join('')}
        <button class="ei-theme-swatch is-planned" disabled aria-label="planned — not designed yet" title="planned — not designed yet"></button>
        <button class="ei-theme-swatch is-planned" disabled aria-label="planned — not designed yet" title="planned — not designed yet"></button>
      </div>
      <p class="ei-note" style="margin-top:10px">manuscript and juniper are new — tap to try them live. the dashed circles are honest placeholders, not themes.</p>
    </section>
    <section class="ei-card">
      <div class="ei-card-head"><span class="ei-card-kicker">advanced</span><span class="ei-tag is-new">new</span></div>
      <div class="ei-set-row" style="margin-top:12px">
        <span class="ei-set-lbl">Advanced diagnostics<small>shows provider / workspace / traces chips on spark — off by default</small></span>
        <button class="ei-switch ${adv ? 'is-on' : ''}" role="switch" aria-checked="${adv}" aria-label="advanced diagnostics" data-toggle-advanced="1" data-testid="advanced-toggle"><i></i></button>
      </div>
    </section>
    <section class="ei-card" data-testid="about-ei">
      <div class="ei-card-head"><span class="ei-card-kicker">about "e"i</span></div>
      <p class="ei-note" style="margin-top:10px">
        Private AI that runs on your phone. Your key stays in Android's Keystore and is never
        shown again. No account, no server, no ads, no telemetry unless you say yes.
        Memory is recorded only after you confirm it — and today it is recorded, not yet used.
      </p>
      <div class="ei-stamp" aria-label="build stamp"><span>build ${stampLine()}</span></div>
    </section>
    <div class="ei-actions">
      <button class="ei-btn ei-btn-primary" data-view="add">add provider</button>
      <button class="ei-btn ei-btn-ghost" data-view="brain">memory</button>
      <button class="ei-btn ei-btn-ghost" data-close="1">close</button>
    </div>
    ${EI_DEBUG ? '<div class="ei-mono ei-muted">twin build · the mock provider is selectable in tests only</div>' : ''}`;
}

function renderAdd(): string {
  const f = state.form;
  const options = PROVIDER_KINDS.map(
    (k) => `<option value="${k.kind}" ${k.kind === f.kind ? 'selected' : ''}>${esc(k.label)}</option>`,
  ).join('');
  const visiblePresets = state.presetsExpanded ? PRESETS : PRESETS.slice(0, 8);
  const hiddenCount = PRESETS.length - 8;
  const presetChips = visiblePresets
    .map(
      (pr) => `<button class="ei-chip ei-kind-chip ${f.presetLabel === pr.label ? 'is-on' : ''}" data-preset="${esc(pr.label)}" aria-pressed="${f.presetLabel === pr.label}">${esc(pr.label)}</button>`,
    )
    .join('');
  return `<div class="ei-card-head"><span class="ei-card-kicker">add provider</span></div>
    <div class="ei-chips-row" aria-label="steps">
      <span class="ei-chip">1 · choose</span><span class="ei-chip">2 · paste key</span><span class="ei-chip">3 · validate</span>
    </div>
    <div class="ei-chips-row" style="margin-top:10px">
      ${presetChips}
      ${state.presetsExpanded ? '' : `<button class="ei-chip ei-kind-chip" data-presets-more="1">+ ${hiddenCount} more</button>`}
      <button class="ei-chip ei-kind-chip ${f.presetLabel === 'custom' ? 'is-on' : ''}" data-preset="custom" aria-pressed="${f.presetLabel === 'custom'}">custom…</button>
    </div>
    <p class="ei-note"><span class="ei-tag is-planned" style="margin-right:6px">planned</span> full catalogue picker — 330 providers, verified presets</p>
    <select id="ei-kind" class="ei-input" data-testid="kind-select" hidden aria-hidden="true" tabindex="-1">${options}</select>
    <label class="ei-field"><span>name</span>
      <input id="ei-name" class="ei-input" type="text" placeholder="${esc(f.kind)}" value="${esc(f.name)}" />
    </label>
    <label class="ei-field"><span>base url</span>
      <input id="ei-base" class="ei-input" type="url" inputmode="url" placeholder="${esc(defaultBaseFor(f.kind) || 'https://your-endpoint/v1')}" value="${esc(f.baseUrl)}" />
    </label>
    <label class="ei-field"><span>api key</span>
      <input id="ei-key" class="ei-input" type="password" autocomplete="off" spellcheck="false" data-testid="key-input" placeholder="paste the key from your provider" />
    </label>
    <div class="ei-note">The key is encrypted with Android's Keystore and is never shown again. Validation spends no tokens — it reads the model list with one request.</div>
    <div class="ei-actions">
      <button class="ei-btn ei-btn-ghost" data-view="list">back</button>
      <button class="ei-btn ei-btn-primary" data-save="1" ${state.busy ? 'disabled' : ''}>save &amp; validate</button>
    </div>
    ${state.notice ? `<div class="ei-status" data-testid="settings-notice">${esc(state.notice)}</div>` : ''}`;
}

function renderDetail(p: ProviderRecord): string {
  const last4 = state.keyLast4[p.id];
  const models = state.models[p.id] ?? cachedModels(p.id) ?? [];
  const age = cacheAgeMs(p.id);
  const search = state.search.toLowerCase();
  const filtered = models.filter((m) => !search || m.id.toLowerCase().includes(search) || (m.label ?? '').toLowerCase().includes(search));
  const caps = modelCapabilities(p.kind, p.defaultModel);
  const mic = showsMicrophone(p.kind, p.defaultModel);
  const ageText = age === null ? 'not fetched yet' : age < 60000 ? `fetched ${Math.round(age / 1000)}s ago` : `fetched ${Math.round(age / 60000)}m ago`;
  const verdict = state.verdict[p.id];
  return `<div class="ei-card-head"><span class="ei-card-kicker">${esc(p.name)}</span><span class="ei-mono">${esc(p.kind)}</span></div>
    ${verdict ? `<div class="ei-status ${verdict.ok ? 'is-ok' : 'is-err'}" data-testid="validate-result" title="${esc(verdict.raw)}">${esc(verdict.text)}</div>` : ''}
    <div class="ei-kv">
      <span>key</span><span data-testid="key-status">${last4 ? `saved ····${esc(last4)}` : 'no key saved'}</span>
      <span>endpoint</span><span class="ei-mono">${esc(p.baseUrl || defaultBaseFor(p.kind))}</span>
      <span>default model</span><span data-testid="default-model">${p.defaultModel ? esc(p.defaultModel) : 'none picked'}</span>
    </div>
    <p class="ei-note">Caps are global for now — set the daily cap in Settings → Providers. <span class="ei-tag is-planned">planned</span> per-provider caps.</p>
    <div class="ei-actions">
      <button class="ei-btn ei-btn-ghost ei-btn-sm" data-validate="${esc(p.id)}" ${state.busy ? 'disabled' : ''}>validate</button>
      <button class="ei-btn ei-btn-ghost ei-btn-sm" data-refresh-models="${esc(p.id)}" ${state.busy ? 'disabled' : ''}>refresh models</button>
    </div>
    <div class="ei-caps-row">${badge('text', caps.text)}${badge('image', caps.image)}${badge('stt', caps.stt)}
      ${mic ? '<button class="ei-chip is-ok" data-testid="mic" disabled title="speech-to-text adapters land later">voice input — adapters land later</button>' : '<span class="ei-chip" data-testid="no-mic">no speech-to-text</span>'}
    </div>
    <label class="ei-field"><span>find a model</span>
      <input id="ei-model-search" class="ei-input" type="search" placeholder="filter by name" value="${esc(state.search)}" />
    </label>
    <div class="ei-mono ei-muted">${filtered.length} of ${models.length} models · ${esc(ageText)}</div>
    ${models.length === 0
      ? `<div class="ei-note" data-testid="models-empty">No models loaded yet. Tap Validate or Refresh models.</div>`
      : `<ul class="ei-files" data-testid="model-list">${filtered
          .slice(0, 200)
          .map(
            (m) => `<li class="ei-file"><button class="ei-file-main" data-pick="${esc(m.id)}">
              <span class="ei-file-icon">${p.defaultModel === m.id ? '●' : '○'}</span>
              <span class="ei-file-name">${esc(m.id)}</span>
              <span class="ei-file-meta">${p.defaultModel === m.id ? 'default' : ''}</span>
            </button></li>`,
          )
          .join('')}</ul>`}
    <div class="ei-actions">
      <button class="ei-btn ei-btn-ghost" data-view="list">back</button>
      <button class="ei-btn ei-btn-danger" data-delete="${esc(p.id)}">delete…</button>
    </div>`;
}

function renderConfirm(p: ProviderRecord): string {
  return `<div class="ei-card-head"><span class="ei-card-kicker">delete provider</span></div>
    <p style="font-family:var(--serif);font-size:16px;line-height:1.6">Delete <b>${esc(p.name)}</b> and its stored key? The saved key is destroyed; the model list cache is cleared. This can't be undone.</p>
    <p class="ei-note">This box ignores taps outside it — use back or keep it to cancel.</p>
    <div class="ei-actions">
      <button class="ei-btn ei-btn-ghost" data-open="${esc(p.id)}">keep it</button>
      <button class="ei-btn ei-btn-danger" data-confirm-delete="${esc(p.id)}">delete for good</button>
    </div>`;
}

function sheetTitle(): string {
  const v = state.view;
  if (v === 'list') return 'settings · providers';
  if (v === 'add') return 'add provider';
  if (v === 'brain') return 'memory';
  if (typeof v === 'object' && v !== null) {
    if ('detail' in v) return `provider · ${provider(v.detail)?.name ?? ''}`;
    if ('confirmDelete' in v) return 'delete provider';
    if ('brainRecord' in v) return 'memory record';
    if ('brainDelete' in v) return 'delete memory';
  }
  return 'settings';
}

function render(): void {
  const el = root();
  const body =
    state.view === 'add'
      ? renderAdd()
      : state.view === 'list'
        ? renderList()
        : state.view === 'brain'
          ? renderBrain()
          : 'detail' in state.view
            ? (() => {
                const p = provider(state.view.detail);
                return p ? renderDetail(p) : renderList();
              })()
            : 'brainRecord' in state.view
              ? renderBrainRecord(state.view.brainRecord)
              : 'brainDelete' in state.view
                ? renderBrainDelete(state.view.brainDelete)
                : (() => {
                    const p = provider(state.view.confirmDelete);
                    return p ? renderConfirm(p) : renderList();
                  })();

  el.innerHTML = `<div class="ei-sheet ei-settings" data-testid="settings">
    <div class="ei-card-head"><span class="ei-sheet-title">${esc(sheetTitle())}</span>
      <span class="ei-lib-spacer"></span>
      <span class="ei-mono">${state.busy ? 'working…' : ''}</span>
      <button class="ei-icon-btn" data-close="1" aria-label="close settings" style="width:40px;height:40px">✕</button>
    </div>
    ${body}
  </div>`;
  wire(el);
  updateModelChip();
  updateProviderChip();
}

function wire(el: HTMLElement): void {
  const click = (sel: string, fn: (b: HTMLButtonElement) => void) =>
    el.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => b.addEventListener('click', () => fn(b)));

  click('[data-close]', () => closeSettings());
  click('[data-theme-set]', (b) => {
    setTheme(b.dataset.themeSet as ThemeId);
    render();
  });
  click('[data-preset]', (b) => {
    const label = b.dataset.preset!;
    if (label === 'custom') {
      state.form = { kind: 'custom', name: '', baseUrl: '', presetLabel: 'custom' };
    } else {
      const pr = PRESETS.find((x) => x.label === label);
      if (pr) state.form = { kind: pr.kind, name: pr.name, baseUrl: pr.base || defaultBaseFor(pr.kind), presetLabel: pr.label };
    }
    render();
  });
  click('[data-presets-more]', () => {
    state.presetsExpanded = true;
    render();
  });
  click('[data-toggle-advanced]', () => {
    setAdvancedVisible(!advancedVisible());
    updateModelChip();
    updateProviderChip();
    render();
  });
  click('[data-view]', (b) => {
    if (b.dataset.view === 'add') state.notice = '';
    state.view = (b.dataset.view as View) ?? 'list';
    render();
  });
  click('[data-open]', (b) => {
    state.view = { detail: b.dataset.open! };
    state.search = '';
    void loadKeyInfo(b.dataset.open!).then(() => preloadModels(b.dataset.open!));
  });
  click('[data-activate]', (b) => {
    setActiveProviderId(b.dataset.activate!);
    render();
  });
  click('[data-save]', () => void saveAndValidate());
  click('[data-validate]', (b) => void runValidation(b.dataset.validate!));
  click('[data-refresh-models]', (b) => void fetchModels(b.dataset.refreshModels!, true));
  click('[data-delete]', (b) => {
    state.view = { confirmDelete: b.dataset.delete! };
    render();
  });
  click('[data-confirm-delete]', (b) => void deleteProvider(b.dataset.confirmDelete!));
  click('[data-pick]', (b) => void pickModel(b.dataset.pick!));
  click('[data-brain-record]', (b) => {
    state.view = { brainRecord: b.dataset.brainRecord! };
    render();
  });
  click('[data-brain-delete]', (b) => {
    state.view = { brainDelete: b.dataset.brainDelete! };
    render();
  });
  click('[data-brain-confirm-delete]', (b) => {
    const result = brainStore().remove(b.dataset.brainConfirmDelete!);
    brainUi.notice = result.ok ? `deleted ${b.dataset.brainConfirmDelete}` : result.reason;
    state.view = 'brain';
    render();
  });
  click('[data-brain-back]', () => {
    state.view = 'brain';
    render();
  });
  click('[data-brain-refresh]', () => render());
  click('[data-brain-consent]', (b) => {
    setBrainConsentFromUi(b.dataset.brainConsent === 'granted' ? 'granted' : 'denied');
    render();
  });
  click('[data-brain-export]', () => {
    brainUi.busy = true;
    void exportBrainSnapshot().then((msg) => {
      brainUi.busy = false;
      brainUi.notice = msg;
      render();
    });
  });
  click('[data-brain-import]', () => {
    brainUi.busy = true;
    void importLatestSnapshot().then((msg) => {
      brainUi.busy = false;
      brainUi.notice = msg;
      render();
    });
  });

  el.querySelector<HTMLSelectElement>('#ei-kind')?.addEventListener('change', (e) => {
    state.form.kind = (e.target as HTMLSelectElement).value as ProviderKind;
    state.form.presetLabel = '';
    render();
  });
  el.querySelector<HTMLInputElement>('#ei-name')?.addEventListener('input', (e) => {
    state.form.name = (e.target as HTMLInputElement).value;
  });
  el.querySelector<HTMLInputElement>('#ei-base')?.addEventListener('input', (e) => {
    state.form.baseUrl = (e.target as HTMLInputElement).value;
  });
  const capInput = el.querySelector<HTMLInputElement>('#ei-daily-cap');
  capInput?.addEventListener('change', () => {
    const v = Number.parseInt(capInput.value, 10);
    const dayCap = Number.isFinite(v) && v >= 0 ? v : 0;
    void EiKeys.budgetSetCaps({ dayCap })
      .then(() => {
        state.dayCap = dayCap;
        state.notice = dayCap > 0 ? `daily cap set to ${dayCap.toLocaleString()} tokens` : 'daily cap off — unlimited';
        render();
      })
      .catch(() => {
        state.notice = 'the cap could not be saved — please try again';
        render();
      });
  });
  if (state.dayCap === null && state.view === 'list' && !capLoading) {
    capLoading = true;
    void EiKeys.budgetGet()
      .then((s) => {
        state.dayCap = s.dayCap;
      })
      .catch(() => {
        state.dayCap = 0;
      })
      .finally(() => {
        capLoading = false;
        if (settingsOpen() && state.view === 'list') render();
      });
  }
  const search = el.querySelector<HTMLInputElement>('#ei-model-search');
  search?.addEventListener('input', (e) => {
    state.search = (e.target as HTMLInputElement).value;
    render();
    el.querySelector<HTMLInputElement>('#ei-model-search')?.focus();
  });
}

async function loadKeyInfo(id: string): Promise<void> {
  try {
    const info = await EiKeys.keyInfo({ providerId: id });
    if (info.saved) state.keyLast4[id] = info.last4;
    else delete state.keyLast4[id];
  } catch {
    delete state.keyLast4[id];
  }
  render();
}

async function preloadModels(id: string): Promise<void> {
  const cached = cachedModels(id);
  if (cached) {
    state.models[id] = cached;
    render();
  } else {
    await fetchModels(id, false);
  }
}

function calmVerdict(
  stateName: string,
  httpStatus: number | null,
  message: string,
  modelCount: number,
): { text: string; ok: boolean; raw: string } {
  const raw = `${stateName}${httpStatus ? ` · ${httpStatus}` : ''} · ${message}`;
  if (stateName === 'valid') {
    return { text: `Key works · ${modelCount} models found`, ok: true, raw };
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return {
      text: `That key wasn't accepted (${httpStatus}). Check you copied the whole key, then try again.`,
      ok: false,
      raw,
    };
  }
  if (stateName === 'refused') {
    return {
      text: "Couldn't reach that provider. Check the address and your connection, then try again.",
      ok: false,
      raw,
    };
  }
  if (message.includes('too large')) {
    return { text: 'That provider sent more than "e"i can read at once. Please try again.', ok: false, raw };
  }
  return { text: 'That provider could not be checked. Please try again.', ok: false, raw };
}

async function fetchModels(id: string, force: boolean): Promise<void> {
  const p = provider(id);
  if (!p) return;
  if (!state.keyLast4[id]) {
    state.verdict[id] = { text: 'Add a key for this provider first.', ok: false, raw: 'no key saved' };
    render();
    return;
  }
  state.busy = true;
  render();
  const out = await validateProvider(p, EiKeys.httpGet);
  state.verdict[id] = calmVerdict(out.report.state, out.report.httpStatus, out.report.message, out.models.length);
  if (out.report.state === 'valid') {
    state.models[id] = out.models;
    putCachedModels(id, out.models);
    p.lastValidatedAt = Date.now();
    p.lastValidationState = 'valid';
    saveProviders(state.providers);
  } else if (force) {
    clearCachedModels(id);
    state.models[id] = [];
  }
  state.busy = false;
  render();
}

async function runValidation(id: string): Promise<void> {
  await fetchModels(id, true);
}

async function saveAndValidate(): Promise<void> {
  const keyInput = document.querySelector<HTMLInputElement>('#ei-key');
  const key = keyInput?.value?.trim() ?? '';
  const f = state.form;
  if (!key) {
    state.notice = "Paste your provider's key to continue.";
    render();
    return;
  }
  state.busy = true;
  render();
  const id = newProviderId();
  const label = PROVIDER_KINDS.find((k) => k.kind === f.kind)?.label ?? f.kind;
  const record: ProviderRecord = {
    id,
    kind: f.kind,
    name: f.name.trim() || label,
    baseUrl: f.baseUrl.trim() || defaultBaseFor(f.kind),
    keyRef: id,
    defaultModel: null,
    createdAt: Date.now(),
  };
  try {
    const saved = await EiKeys.saveKey({ providerId: id, key });
    state.keyLast4[id] = saved.last4;
    state.providers = [...state.providers, record];
    saveProviders(state.providers);
    if (!activeProvider(state.providers) || state.providers.length === 1) setActiveProviderId(id);
    // The input held the only plaintext copy in the app; drop it now.
    if (keyInput) keyInput.value = '';
    state.form = { kind: f.kind, name: '', baseUrl: '', presetLabel: f.presetLabel };
    state.busy = false;
    state.view = { detail: id };
    render();
    await fetchModels(id, true);
    if (state.verdict[id]?.ok) {
      // Pick a sensible default so the header chip tells the truth immediately.
      const models = state.models[id] ?? [];
      const first = models.find((m) => /mini|flash|4o|sonnet/i.test(m.id)) ?? models[0];
      if (first) await pickModel(first.id);
    }
  } catch (e) {
    state.busy = false;
    state.notice = 'The key could not be saved. Please try again.';
    render();
  }
}

async function pickModel(modelId: string): Promise<void> {
  const view = state.view;
  if (!view || typeof view === 'string' || !('detail' in view)) return;
  const p = provider(view.detail);
  if (!p) return;
  const updated = { ...p, defaultModel: modelId };
  state.providers = state.providers.map((x) => (x.id === p.id ? updated : x));
  saveProviders(state.providers);
  render();
}

async function deleteProvider(id: string): Promise<void> {
  try {
    await EiKeys.deleteKey({ providerId: id });
  } catch {
    /* the record goes either way; a leftover blob is unreachable */
  }
  clearCachedModels(id);
  state.providers = state.providers.filter((p) => p.id !== id);
  saveProviders(state.providers);
  delete state.keyLast4[id];
  delete state.models[id];
  delete state.verdict[id];
  if (state.providers.length === 0) setActiveProviderId(null);
  state.view = 'list';
  state.notice = 'provider deleted';
  render();
}

/** Keeps the home chip honest about what is actually configured. */
export function updateProviderChip(): void {
  const chip = document.getElementById('ei-providers-chip');
  if (!chip) return;
  chip.hidden = !advancedVisible();
  const providers = loadProviders();
  if (providers.length === 0) {
    chip.textContent = 'providers: none';
    chip.setAttribute('title', 'no provider configured');
    return;
  }
  const active = activeProvider(providers);
  chip.textContent = `providers: ${providers.length}`;
  chip.setAttribute(
    'title',
    providers.map((p) => `${p.name}${p.id === active?.id ? ' (active)' : ''}`).join(', '),
  );
}

/** Writes the model that will actually run into the header chip. */
let bindingsBound = false;
let capLoading = false;

/**
 * G3.4: additive freshness bindings (bound once, lazily, on first chip
 * update). Provider-store writes refresh chips and — while the sheet is
 * open — the settings list; brain-store writes refresh brain views.
 * Re-renders only read state, so subscription → render cannot loop.
 */
function ensureBindings(): void {
  if (bindingsBound) return;
  bindingsBound = true;
  subscribeProviders(() => {
    updateModelChip();
    updateProviderChip();
    if (settingsOpen()) {
      refreshProviders();
      render();
    }
  });
  brainStore().subscribe(() => {
    if (!settingsOpen()) return;
    const v = state.view;
    if (v === 'brain' || (typeof v === 'object' && v !== null && ('brainRecord' in v || 'brainDelete' in v))) {
      render();
    }
  });
}

export function updateModelChip(): void {
  ensureBindings();
  const chip = document.getElementById('ei-model-chip');
  if (!chip) return;
  const p = activeProvider(state.providers.length ? state.providers : loadProviders());
  const nameEl = chip.querySelector<HTMLElement>('.ei-model-name');
  const setName = (v: string) => {
    if (nameEl) nameEl.textContent = v;
    else chip.textContent = v;
  };
  if (!p) {
    setName(EI_DEBUG ? 'mock' : 'no model');
    chip.setAttribute('title', EI_DEBUG ? 'twin build: mock provider' : 'no provider configured');
    return;
  }
  setName(p.defaultModel ?? 'no model picked');
  chip.setAttribute('title', `${p.name}${p.defaultModel ? '' : ' · pick a model in settings'}`);
}

function isDestructiveView(): boolean {
  const v = state.view;
  return typeof v === 'object' && v !== null && 'confirmDelete' in v;
}

export function openSettings(view: View = 'list'): void {
  refreshProviders();
  state.view = view;
  state.notice = '';
  root().classList.add('is-open');
  render();
  // G4: sheet primitive owns backdrop/Escape/back/focus/scroll-lock.
  // Destructive confirm-delete suppresses backdrop dismissal only;
  // Escape/back still cancel (closing never confirms).
  openSheet({
    key: 'settings',
    host: root(),
    focusInitial: 'first',
    dismissOnBackdrop: () => !isDestructiveView(),
    onClose: () => {
      root().classList.remove('is-open');
      root().innerHTML = '';
    },
  });
  void Promise.all(state.providers.map((p) => loadKeyInfo(p.id))).then(() => render());
}

export function closeSettings(): void {
  if (sheetOpen()) {
    closeSheet('api');
    return;
  }
  root().classList.remove('is-open');
  root().innerHTML = '';
}

export function settingsOpen(): boolean {
  return root().classList.contains('is-open');
}
