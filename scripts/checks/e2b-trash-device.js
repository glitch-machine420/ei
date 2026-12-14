(async () => {
  // Folder trash: index entry, restore with contents, purge behind a confirm, and
  // the refusals that must hold (no confirm, traversal id, the index itself,
  // ei's own home).
  const ws = window.__eiWorkspace;
  const out = {};

  await ws.delete({ path: 'e2b-trash-dir' }).catch(() => {});
  await ws.mkdir({ path: 'e2b-trash-dir/sub' });
  await ws.writeText({ path: 'e2b-trash-dir/a.txt', content: 'alpha\n' });
  await ws.writeText({ path: 'e2b-trash-dir/sub/b.txt', content: 'beta\n' });

  const t = await ws.trash({ path: 'e2b-trash-dir' });
  out.trashed = t;
  out.goneFromRoot = !(await ws.list({ path: '' })).entries.some((e) => e.name === 'e2b-trash-dir');
  const list = await ws.trashList();
  out.indexEntry = list.entries.find((e) => e.id === t.id) ?? null;

  const restored = await ws.restore({ id: t.id });
  out.restore = restored;
  const back = await ws.list({ path: 'e2b-trash-dir' });
  out.restoredNames = back.entries.map((e) => e.name);
  out.restoredNestedContent = (await ws.readText({ path: 'e2b-trash-dir/sub/b.txt' })).text.trim();
  out.goneFromTrash = !(await ws.trashList()).entries.some((e) => e.id === t.id);

  const t2 = await ws.trash({ path: 'e2b-trash-dir' });
  out.secondTrashId = t2.id;

  try {
    await ws.purge({ id: t2.id });
    out.purgeWithoutConfirm = 'ALLOWED';
  } catch (e) {
    out.purgeWithoutConfirm = e.message;
  }
  try {
    await ws.purge({ id: '../ei-home', confirm: true });
    out.purgeTraversal = 'ALLOWED';
  } catch (e) {
    out.purgeTraversal = e.message;
  }
  try {
    await ws.purge({ id: 'index.json', confirm: true });
    out.purgeIndex = 'ALLOWED';
  } catch (e) {
    out.purgeIndex = e.message;
  }
  try {
    await ws.trash({ path: 'ei-home' });
    out.trashHome = 'ALLOWED';
  } catch (e) {
    out.trashHome = e.message;
  }

  out.purge = await ws.purge({ id: t2.id, confirm: true });
  const afterPurge = await ws.trashList();
  out.stillListed = afterPurge.entries.some((e) => e.id === t2.id);
  out.trashCount = afterPurge.entries.length;
  out.trashIds = afterPurge.entries.map((e) => e.id);
  return JSON.stringify(out, null, 1);
})()
