// ScriptedProvider (spec §9.3): returns canned outputs keyed by (role, hash(input)).
// Can emit malformed JSON, timeouts, and oversize outputs on demand. No network.

import { fnv1a32 } from '../signature.js';

export class ScriptedProvider {
  constructor(script = []) {
    this.script = new Map();
    for (const entry of script) this.script.set(entry.key, entry);
    this.calls = [];
  }

  key(role, input) {
    const body = typeof input === 'string' ? input : JSON.stringify(input);
    return role + ':' + fnv1a32(body);
  }

  add(role, input, output, behavior = 'ok') {
    this.script.set(this.key(role, input), { role, output, behavior });
    return this;
  }

  complete({ role, input }) {
    const k = this.key(role, input);
    this.calls.push({ role, key: k });
    const e = this.script.get(k);
    if (!e) return { role, output: null, behavior: 'empty' };
    if (e.behavior === 'timeout') throw new Error('SCRIPTED_TIMEOUT');
    if (e.behavior === 'malformed') return { role, output: '{not json', behavior: 'malformed' };
    if (e.behavior === 'oversize') return { role, output: 'x'.repeat(100000), behavior: 'oversize' };
    return { role, output: e.output, behavior: 'ok' };
  }
}