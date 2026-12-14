(async () => {
  // Reset the per-root acknowledgement so the warning is provably driven by the
  // root's shape, not by leftover state, then reload the app.
  const ws = window.__eiWorkspace;
  const root = await ws.getRoot();
  Object.keys(localStorage)
    .filter((k) => k.startsWith('ei-root-ack:'))
    .forEach((k) => localStorage.removeItem(k));
  location.hash = '#/files';
  setTimeout(() => location.reload(), 50);
  return JSON.stringify({ cleared: true, rootUri: root.uri, name: root.name }, null, 1);
})()
