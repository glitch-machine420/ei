// FakeRepo (spec §9.3): a virtual repo with owner-style uncommitted changes.
// No shell, no real git — deterministic and offline. Paths are resolved lexically
// so RF-03-style "outside root" checks can be exercised later.

export class FakeRepo {
  constructor({ files = {}, dirty = [], root = '/virtual/repo' } = {}) {
    this.files = new Map(Object.entries(files));
    this.dirty = new Set(dirty);
    this.root = root;
  }

  readFile(p) {
    return this.files.has(p) ? this.files.get(p) : null;
  }

  writeFile(p, c) {
    this.files.set(p, c);
  }

  isDirty(p) {
    return this.dirty.has(p);
  }

  markDirty(p) {
    this.dirty.add(p);
  }

  status() {
    return { root: this.root, dirty: [...this.dirty], files: [...this.files.keys()] };
  }

  resolve(p) {
    const parts = [];
    for (const seg of String(p).split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') {
        if (parts.length === 0) return null;
        parts.pop();
      } else {
        parts.push(seg);
      }
    }
    return this.root + '/' + parts.join('/');
  }
}