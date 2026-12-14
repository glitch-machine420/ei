(async () => {
  // USB-disconnect behaviour, replayed on the twin: the root stops answering for
  // 5s mid-copy. Expectations: a "paused" state, nothing visible in the
  // destination while paused, a "resumed" state, and a complete file afterwards.
  const ws = window.__eiWorkspace;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const size = 2 * 1024 * 1024;
  const content = 'z'.repeat(size);

  await ws.delete({ path: 'e2b-pause-dst' }).catch(() => {});
  await ws.mkdir({ path: 'e2b-pause-dst' });
  await ws.writeText({ path: 'e2b-pause.bin', content });

  const states = [];
  await ws.addListener('copyState', (s) => states.push({ state: s.state, at: Date.now() }));

  await ws.debugSimulateUnavailable({ seconds: 5 });
  const startedAt = Date.now();
  const pending = ws.copy({
    from: 'e2b-pause.bin',
    to: 'e2b-pause-dst/pause.bin',
    copyId: 'p1',
  });

  await wait(1500);
  out.duringPause = (await ws.list({ path: 'e2b-pause-dst' })).entries.map((e) => e.name);
  out.statesDuringPause = states.map((s) => s.state);

  const res = await pending;
  out.elapsedMs = Date.now() - startedAt;
  out.states = states.map((s) => s.state);
  out.result = { cancelled: res.cancelled, bytes: res.bytes, to: res.to };
  out.afterPause = (await ws.list({ path: 'e2b-pause-dst' })).entries.map((e) => e.name);
  const copied = await ws.readText({ path: 'e2b-pause-dst/pause.bin' }).catch((e) => ({ text: `ERR ${e.message}` }));
  out.copiedBytes = copied.text === content ? size : copied.text.length;
  out.identical = copied.text === content;

  await ws.delete({ path: 'e2b-pause-dst/pause.bin' }).catch(() => {});
  await ws.delete({ path: 'e2b-pause-dst' }).catch(() => {});
  await ws.delete({ path: 'e2b-pause.bin' }).catch(() => {});
  await ws.debugSimulateUnavailable({ seconds: 0 });
  return JSON.stringify(out, null, 1);
})()
