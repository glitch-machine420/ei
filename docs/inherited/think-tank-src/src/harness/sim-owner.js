// SimOwner (spec §9.3): scripted owner behavior for simulation tests.
// Actions: approve | reject | edit | rollback | correction | noop.

export class SimOwner {
  constructor(actions = []) {
    this.actions = actions.slice();
    this.i = 0;
    this.log = [];
  }

  next() {
    const a = this.actions[this.i] || { type: 'noop' };
    this.i += 1;
    this.log.push(a);
    return a;
  }

  reset() {
    this.i = 0;
    this.log = [];
  }
}