// Scout (spec §6.12): deterministic taste mining. A suggestion requires >=3
// independent supporting events, is shown at most once per day, is never active
// until the owner accepts, and dismissed patterns are suppressed 30 days. The
// Scout NEVER writes doctrine itself.

const PHRASES = [/\bdon'?t\b/i, /\bnever\b/i, /\balways\b/i, /\binstead\b/i, /\bstop\b/i];
const DAY = 24 * 3600 * 1000;

export function extractPattern(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  return PHRASES.some((re) => re.test(t)) ? t.toLowerCase() : null;
}

export class Scout {
  constructor({ clock, suppressDays = 30 } = {}) {
    this.clock = clock;
    this.suppressDays = suppressDays;
    this.buffers = new Map();
    this.items = [];
    this.dismissed = new Map();
    this.lastShown = new Map();
  }

  ingest(signal) {
    if (!signal || signal.type !== 'owner_message') return null;
    const pat = extractPattern(signal.text);
    if (!pat) return null;
    const buf = this.buffers.get(pat) || [];
    if (!buf.some((e) => e.taskId === signal.taskId)) buf.push(signal);
    this.buffers.set(pat, buf);
    if (buf.length < 3) return null;
    return this._maybeSuggest(pat);
  }

  _dismissedActive(pat) {
    const t = this.dismissed.get(pat);
    if (t == null) return false;
    return this.clock.wallMs() - t < this.suppressDays * DAY;
  }

  _shownToday(pat) {
    const t = this.lastShown.get(pat);
    if (t == null) return false;
    return Math.floor(t / DAY) === Math.floor(this.clock.wallMs() / DAY);
  }

  _maybeSuggest(pat) {
    if (this._dismissedActive(pat) || this._shownToday(pat)) return null;
    const buf = this.buffers.get(pat) || [];
    const s = {
      id: 'S' + (this.items.length + 1),
      pattern: pat,
      support: buf.length,
      state: 'pending',
      rationale: null,
      evidence: buf.map((e) => ({ taskId: e.taskId, sessionId: e.sessionId })),
    };
    this.items.push(s);
    this.lastShown.set(pat, this.clock.wallMs());
    return s;
  }

  suggestions() {
    return this.items;
  }

  pending() {
    return this.items.filter((s) => s.state === 'pending');
  }

  active(id) {
    const s = this.items.find((x) => x.id === id);
    return !!s && s.state === 'accepted';
  }

  accept(id, { actor = 'owner', rationale } = {}) {
    if (actor !== 'owner') throw new Error('only the owner may accept');
    const s = this.items.find((x) => x.id === id);
    if (!s) return null;
    s.state = 'accepted';
    s.rationale = rationale || null;
    return s;
  }

  dismiss(id) {
    const s = this.items.find((x) => x.id === id);
    if (!s) return null;
    s.state = 'dismissed';
    this.dismissed.set(s.pattern, this.clock.wallMs());
    return s;
  }

  remove(id) {
    this.items = this.items.filter((x) => x.id !== id);
  }
}