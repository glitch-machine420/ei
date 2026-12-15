(async () => {
  const ws = window.__eiWorkspace;
  const r = await ws.inspectRoot();
  const avail = await ws.rootAvailable();
  return JSON.stringify(
    {
      selected: r.selected,
      name: r.name,
      kind: r.kind,
      entryCount: r.entryCount,
      volumeRoot: r.volumeRoot,
      writable: r.writable,
      available: avail.available,
    },
    null,
    1,
  );
})()
