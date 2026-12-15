import { describe, expect, it } from 'vitest';
import { LibraryStore, type LibraryStorage } from '../src/library/store';
import { BrainStore, type BrainStorage } from '../src/brain/store';
import {
  putCachedModels,
  resetProviderStoreForTests,
  saveProviders,
  setActiveProviderId,
  subscribeProviders,
  type ProviderRecord,
} from '../src/agent/providers/store';

/**
 * G3: subscribe/notify on the library store — fires once per mutation,
 * subscriber errors are isolated, chained actions do not loop.
 */

function memStorage(): LibraryStorage {
  const m = new Map<string, string>();
  return {
    get: (k) => m.get(k) ?? null,
    set: (k, v) => void m.set(k, v),
    remove: (k) => void m.delete(k),
  };
}

describe('library store subscribe (G3)', () => {
  it('fires once per mutation type', () => {
    const store = new LibraryStore({ storage: memStorage(), now: () => new Date(1700000000000) });
    let count = 0;
    store.subscribe(() => {
      count += 1;
    });

    const added = store.addLink('https://example.com/a', { take: 'one' });
    expect(count).toBe(1);
    expect(added.ok).toBe(true);
    const id = added.ok ? added.item.id : '';

    store.setTake(id, 'two');
    expect(count).toBe(2);

    store.addFolder('Reading');
    expect(count).toBe(3);

    const folder = store.folders().find((f) => f.name === 'Reading')!;
    store.moveItem(id, folder.id);
    expect(count).toBe(4);

    store.markFetching(id);
    expect(count).toBe(5);

    store.applyFetchOutcome(id, {
      status: 'indexed',
      title: 'Example',
      excerpt: 'body',
      favicon: null,
      attempts: 1,
    } as never);
    expect(count).toBe(6);

    store.setTier('example.com', 'Primary');
    expect(count).toBe(7);

    store.setMetadataOnly(true);
    expect(count).toBe(8);
    store.setMetadataOnly(false);
    expect(count).toBe(9);

    store.setLastFolder('general' as never);
    // setLastFolder with unknown id is a no-op (returns false, no persist).
    const before = count;
    expect(store.setLastFolder(folder.id)).toBe(true);
    expect(count).toBe(before + 1);

    const removed = store.deleteItem(id);
    expect(removed).not.toBeNull();
    expect(count).toBe(before + 2);
  });

  it('isolates throwing subscribers and supports unsubscribe', () => {
    const store = new LibraryStore({ storage: memStorage() });
    const seen: string[] = [];
    store.subscribe(() => {
      throw new Error('listener boom');
    });
    const off = store.subscribe(() => {
      seen.push('second');
    });
    // Mutation must not throw despite the throwing listener.
    expect(() => store.addFolder('X')).not.toThrow();
    expect(seen).toEqual(['second']);

    off();
    store.addFolder('Y');
    expect(seen).toEqual(['second']);
  });

  it('brain store: fires per append (propose/confirm/retract/remove), isolated', () => {
    const mem = new Map<string, string>();
    const storage: BrainStorage = {
      get: (k) => mem.get(k) ?? null,
      set: (k, v) => void mem.set(k, v),
      remove: (k) => void mem.delete(k),
    };
    const brain = new BrainStore({ storage, consent: () => 'granted' });
    let count = 0;
    brain.subscribe(() => {
      count += 1;
    });
    brain.subscribe(() => {
      throw new Error('boom');
    });

    const made = brain.propose({
      kind: 'decision',
      title: 'T',
      text: 'body',
      provenance: { traceIds: ['trace-1'] },
    });
    expect(made.ok).toBe(true);
    expect(count).toBe(1);
    const id = made.ok ? made.value.id : '';

    const confirmed = brain.confirm(id, { confidence: 'low' });
    expect(confirmed.ok).toBe(true);
    expect(count).toBe(2);

    // supersede = propose append + supersede append = 2 persisted writes.
    const sup = brain.supersede(id, { kind: 'decision', title: 'T2', text: 'body2' });
    expect(sup.ok).toBe(true);
    expect(count).toBe(4);

    const newId = sup.ok ? sup.value.id : '';
    expect(brain.retract(newId).ok).toBe(true);
    expect(count).toBe(5);

    expect(brain.remove(newId).ok).toBe(true);
    expect(count).toBe(6);

    // Failed writes (no such record) must not notify.
    expect(brain.retract('dec-9999').ok).toBe(false);
    expect(count).toBe(6);
  });

  it('provider store: fires per public write, isolated, unsubscribe works', () => {
    resetProviderStoreForTests();
    let count = 0;
    const off = subscribeProviders(() => {
      count += 1;
    });
    subscribeProviders(() => {
      throw new Error('boom');
    });

    const rec: ProviderRecord = {
      id: 'p1',
      kind: 'openai',
      name: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      keyRef: 'p1',
      defaultModel: 'gpt-5',
      createdAt: 1,
    };
    saveProviders([rec]);
    expect(count).toBe(1);

    setActiveProviderId('p1');
    expect(count).toBe(2);

    putCachedModels('p1', [{ id: 'gpt-5', label: 'GPT-5' }]);
    expect(count).toBe(3);

    setActiveProviderId(null);
    expect(count).toBe(4);

    off();
    saveProviders([]);
    expect(count).toBe(4);
  });

  it('chained actions notify linearly (no loop amplification)', () => {
    const store = new LibraryStore({ storage: memStorage() });
    let notifications = 0;
    // A subscriber that reads state (like a UI render) must not re-enter.
    store.subscribe(() => {
      notifications += 1;
      void store.items();
      void store.folders();
    });
    for (let i = 0; i < 25; i++) store.addFolder(`F${i}`);
    expect(notifications).toBe(25);
  });
});
