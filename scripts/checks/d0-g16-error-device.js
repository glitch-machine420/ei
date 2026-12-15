(async () => {
  // G1 item 6 device proof: a run error renders from state and SURVIVES a
  // forced re-render (mode toggle re-renders spark). Before the fix the
  // error was a prepended DOM node that render() wiped.
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 20000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await wait(200);
    }
    return null;
  };
  const out = {};
  // Seed a custom provider pointing at the fake server's mid-stream-error
  // route, with a bogus probe key (twin loopback allowed).
  localStorage.setItem('ei-providers-v1', JSON.stringify([{
    id: 'g16-probe', kind: 'custom', name: 'fake-miderr',
    baseUrl: 'http://127.0.0.1:8787/miderr', keyRef: 'g16-ref',
    defaultModel: 'fake-1', createdAt: Date.now(),
  }]));
  localStorage.setItem('ei-active-provider-v1', 'g16-probe');
  await window.__eiProviders.saveKey({ providerId: 'g16-ref', key: 'd0-unauthenticated-probe' });
  location.hash = '#/spark';
  await wait(1800);
  const task = document.querySelector('#ei-task');
  if (task) {
    task.value = 'say hi';
    task.dispatchEvent(new Event('input', { bubbles: true }));
  }
  document.querySelector('[data-action="run"]')?.click();
  const errEl = await until(() => document.querySelector('[data-testid="spark-error"]'));
  out.errorBeforeRerender = errEl ? errEl.textContent : null;
  // Force re-render via the mode segmented control.
  document.querySelector('[data-mode="ask"]')?.click();
  await wait(800);
  const after = document.querySelector('[data-testid="spark-error"]');
  out.errorAfterRerender = after ? after.textContent : null;
  out.survivesRerender = Boolean(after && out.errorBeforeRerender);
  try { await window.__eiProviders.deleteKey({ providerId: 'g16-ref' }); } catch {}
  return JSON.stringify(out, null, 1);
})()
