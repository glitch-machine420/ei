(async () => {
  // Copy, conflict, overwrite, move and cancel — all through the same bridge the
  // UI uses. The pause/cancel case uses the twin-only seam that makes streams
  // fail, so the cancel lands while the operation is genuinely paused.
  const ws = window.__eiWorkspace;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = {};
  const content = 'hello ei copy\n'.repeat(1000); // 14000 bytes

  await ws.mkdir({ path: 'e2b-copy-dst' }).catch(() => {});
  await ws.writeText({ path: 'e2b-copy-src.txt', content });

  const progress = [];
  await ws.addListener('copyProgress', (p) => progress.push(p));

  const r1 = await ws.copy({ from: 'e2b-copy-src.txt', to: 'e2b-copy-dst/src.txt', copyId: 'c1' });
  out.copy = { bytes: r1.bytes, to: r1.to, cancelled: r1.cancelled };
  out.progressEvents = progress.length;
  out.progressFinishedAt = progress.length ? progress[progress.length - 1].percent : null;
  out.identical = (await ws.readText({ path: 'e2b-copy-dst/src.txt' })).text === content;

  try {
    await ws.copy({ from: 'e2b-copy-src.txt', to: 'e2b-copy-dst/src.txt', copyId: 'c2' });
    out.conflict = 'ALLOWED';
  } catch (e) {
    out.conflict = `${e.message} | code=${e.code || ''}`;
  }
  out.destIntactAfterConflict = (await ws.readText({ path: 'e2b-copy-dst/src.txt' })).text.length === content.length;

  const r3 = await ws.copy({
    from: 'e2b-copy-src.txt',
    to: 'e2b-copy-dst/src.txt',
    overwrite: true,
    copyId: 'c3',
  });
  out.overwrite = { bytes: r3.bytes, cancelled: r3.cancelled };

  const r4 = await ws.copy({
    from: 'e2b-copy-src.txt',
    to: 'e2b-copy-dst/moved.txt',
    move: true,
    copyId: 'c4',
  });
  const home = await ws.list({ path: '' });
  out.move = { bytes: r4.bytes, moved: r4.moved };
  out.moveRemovedSource = !home.entries.some((e) => e.name === 'e2b-copy-src.txt');
  out.destNames = (await ws.list({ path: 'e2b-copy-dst' })).entries.map((e) => e.name);

  await ws.writeText({ path: 'e2b-cancel-src.bin', content: 'y'.repeat(3 * 1024 * 1024) });
  await ws.debugSimulateUnavailable({ seconds: 30 });
  const pending = ws.copy({
    from: 'e2b-cancel-src.bin',
    to: 'e2b-copy-dst/cancel.bin',
    copyId: 'c5',
  });
  await wait(1500);
  await ws.cancelCopy();
  const r5 = await pending;
  out.cancel = { cancelled: r5.cancelled, bytes: r5.bytes };
  const afterCancel = (await ws.list({ path: 'e2b-copy-dst' })).entries.map((e) => e.name);
  out.destAfterCancel = afterCancel;
  out.noPartialLeft = !afterCancel.some((n) => n.includes('ei-part') || n === 'cancel.bin');
  await ws.debugSimulateUnavailable({ seconds: 0 });

  // clean up the fixtures
  for (const p of ['e2b-copy-dst/moved.txt', 'e2b-copy-dst/src.txt', 'e2b-cancel-src.bin']) {
    await ws.delete({ path: p }).catch(() => {});
  }
  await ws.delete({ path: 'e2b-copy-dst' }).catch(() => {});
  return JSON.stringify(out, null, 1);
})()
