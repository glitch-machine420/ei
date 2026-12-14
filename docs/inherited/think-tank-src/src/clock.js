// Clock seam (spec Part 5 "monotonic time", G22).
// Wall time (ts_ms) is for display only. Monotonic time (mono_ms) drives
// ordering and decay so a wall-clock jump cannot revive or kill a belief.

export class SystemClock {
  wallMs() {
    return Date.now();
  }

  monoMs() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return Math.floor(performance.now());
    }
    return Date.now();
  }
}

export class FakeClock {
  constructor({ wallMs = 1700000000000, monoMs = 0 } = {}) {
    this._wall = wallMs;
    this._mono = monoMs;
  }

  wallMs() {
    return this._wall;
  }

  monoMs() {
    return this._mono;
  }

  setWall(ms) {
    this._wall = ms | 0;
  }

  setMono(ms) {
    this._mono = ms | 0;
  }

  advance(ms) {
    this._wall += ms;
    this._mono += ms;
  }

  jumpWall(ms) {
    this._wall = ms | 0;
  }
}