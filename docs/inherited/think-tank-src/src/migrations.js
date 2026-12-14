// Additive, versioned migrations (spec Part 5). Up creates only missing stores;
// down drops only what that version added. Base data in other stores is untouched.
// Append new versions; never rewrite an existing version's up/down.

export const MIGRATIONS = [
  {
    version: 1,
    up(store) {
      store.createTable('tt_event');
      store.createTable('tt_outcome');
    },
    down(store) {
      store.dropTable('tt_event');
      store.dropTable('tt_outcome');
    },
  },
];

export const LATEST_VERSION = MIGRATIONS.reduce((m, x) => Math.max(m, x.version), 0);

export function migrateUp(store, target = LATEST_VERSION) {
  for (const m of MIGRATIONS) {
    if (m.version <= store.getSchemaVersion()) continue;
    if (m.version > target) break;
    m.up(store);
    store.setSchemaVersion(m.version);
  }
  return store.getSchemaVersion();
}

export function migrateDown(store, target = 0) {
  const ordered = MIGRATIONS.slice().sort((a, b) => b.version - a.version);
  for (const m of ordered) {
    if (m.version > store.getSchemaVersion()) continue;
    if (m.version <= target) break;
    m.down(store);
    store.setSchemaVersion(m.version - 1);
  }
  return store.getSchemaVersion();
}