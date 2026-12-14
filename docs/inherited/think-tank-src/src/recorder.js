// Event Recorder, RECORD-ONLY (spec §3.2, §13.2 step 6).
// Discipline reused from app/public/matey-context.js capToolResult: tool output is
// truncated to the 4,000-token pattern (head + tail + reference marker), and
// redaction runs BEFORE persistence (INV-09 / G24).

import { normalizeSignature, sigHash } from './signature.js';
import { redactDeep, looksSecret } from './redaction.js';

export const TOOL_TOKEN_LIMIT = 4000;

// Offline, dependency-free token estimate (chars/4 fallback, matches the app).
export function countTokens(text) {
  return Math.ceil(String(text == null ? '' : text).length / 4);
}

export function capPayload(obj, { limit = TOOL_TOKEN_LIMIT, ref = 'ref' } = {}) {
  const json = typeof obj === 'string' ? obj : JSON.stringify(obj);
  const total = countTokens(json);
  if (total <= limit) {
    return { text: json, truncated: false, originalTokens: total, keptTokens: total, cutTokens: 0, ref };
  }
  const tailTokens = Math.min(Math.floor(limit * 0.2), Math.floor(total / 4));
  const tail = json.slice(Math.max(0, json.length - tailTokens * 4));
  const marker = `\n\n[Tool output truncated: showing ~HEAD of ${total} tokens; stored by reference ${ref}]`;
  const budget = limit - countTokens(marker) - countTokens(tail) - 2;
  let lo = 0;
  let hi = json.length;
  let best = '';
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (countTokens(json.slice(0, mid)) <= budget) {
      best = json.slice(0, mid);
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  const text = best + tail + marker;
  const keptTokens = countTokens(text);
  return {
    text,
    truncated: true,
    originalTokens: total,
    keptTokens,
    cutTokens: Math.max(0, total - keptTokens),
    ref,
  };
}

export class EventRecorder {
  constructor({ store, clock, redactor = redactDeep, limit = TOOL_TOKEN_LIMIT } = {}) {
    this.store = store;
    this.clock = clock;
    this.redactor = redactor;
    this.limit = limit;
    this._seq = 0;
  }

  record(input) {
    const sig = normalizeSignature(input.signature);
    const ref = `evt:${input.session_id || 's'}:${this._seq + 1}`;
    const redacted = this.redactor(input.payload == null ? {} : input.payload);
    const capped = capPayload(redacted, { limit: this.limit, ref: input.ref || ref });
    if (looksSecret(capped.text)) capped.text = '[REDACTED:blocked]';
    this._seq += 1;
    const evt = {
      id: input.id || `evt_${input.session_id || 's'}_${String(this._seq).padStart(6, '0')}`,
      task_id: input.task_id,
      session_id: input.session_id,
      ts_ms: this.clock.wallMs(),
      mono_ms: this.clock.monoMs(),
      kind: input.kind,
      signature: sig,
      sig_hash: sigHash(sig),
      trust: input.trust || 'agent',
      payload: capped.text,
      payload_truncated: capped.truncated,
      payload_original_tokens: capped.originalTokens,
      tokens_in: input.tokens_in || 0,
      tokens_out: input.tokens_out || 0,
    };
    this.store.transaction((s) => s.appendEvent(evt));
    return evt;
  }
}