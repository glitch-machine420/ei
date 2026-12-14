// ThinkTankStore interface + P0 in-memory adapter (spec Part 5).
// A future IndexedDB adapter implements the SAME contract; the store-contract
// suite (test/store-contract.test.mjs) runs unchanged against any adapter.

export class InMemoryStore {
  constructor() {
    this._tables = new Map();
    this._schemaVersion = 0;
    this.closed = false;
  }

  _t(name) {
    if (!this._tables.has(name)) this._tables.set(name, []);
    return this._tables.get(name);
  }

  hasTable(name) {
    return this._tables.has(name);
  }

  createTable(name) {
    if (!this._tables.has(name)) this._tables.set(name, []);
  }

  dropTable(name) {
    this._tables.delete(name);
  }

  getSchemaVersion() {
    return this._schemaVersion;
  }

  setSchemaVersion(v) {
    this._schemaVersion = v | 0;
  }

  appendEvent(evt) {
    this._t('tt_event').push(evt);
    return evt;
  }

  getEvents(filter = {}) {
    let evs = this._t('tt_event');
    if (filter.taskId) evs = evs.filter((e) => e.task_id === filter.taskId);
    if (typeof filter.sigHash === 'number') evs = evs.filter((e) => e.sig_hash === filter.sigHash);
    if (typeof filter.sinceMonoMs === 'number') evs = evs.filter((e) => e.mono_ms >= filter.sinceMonoMs);
    if (typeof filter.untilMonoMs === 'number') evs = evs.filter((e) => e.mono_ms <= filter.untilMonoMs);
    return evs.slice();
  }

  countEvents(filter) {
    return this.getEvents(filter).length;
  }

  transaction(fn) {
    return fn(this);
  }

  close() {
    this.closed = true;
  }
}