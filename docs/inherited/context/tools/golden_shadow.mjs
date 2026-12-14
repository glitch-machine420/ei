/* Golden-set shadow run (P2 Step 8). 5 tasks x 5 calls = 25, HarnessMock-style (no network). */
const V2 = await import('file:///home/prp/Documents/Matey/app/public/context-v2/index.js');
import { readFileSync } from 'node:fs';

const PROJECT = readFileSync('/home/prp/Documents/Matey/app/public/context-v2/PROJECT.md', 'utf8');
V2.setContextV2Enabled(true);

const TOOLS = [
  { type: 'function', function: { name: 'read_file', description: 'Read a file', parameters: { type: 'object', properties: { filePath: { type: 'string' } } } } },
  { type: 'function', function: { name: 'write_file', description: 'Write a file', parameters: { type: 'object', properties: { filePath: { type: 'string' }, content: { type: 'string' } } } } },
  { type: 'function', function: { name: 'edit_file', description: 'Edit a file', parameters: { type: 'object', properties: { filePath: { type: 'string' } } } } },
];

const TASKS = [
  { id: 'T1-add-feature', runtimeGraph: false, projectMd: '', prompt: 'Add a retry button', result: '// src/composer.js\n' + 'x'.repeat(1200) },
  { id: 'T2-fix-test', runtimeGraph: false, projectMd: '', prompt: 'Fix failing test', result: '38 passed, 1 failed: testComposer' },
  { id: 'T3-refactor', runtimeGraph: true, projectMd: '', prompt: 'Refactor dispatcher', result: '// src/dispatcher.js\n' + 'y'.repeat(1500) },
  { id: 'T4-build-error', runtimeGraph: false, projectMd: '', prompt: 'Fix build error', result: 'BUILD ERROR: unresolved import' },
  { id: 'T5-resume', runtimeGraph: true, projectMd: '', prompt: 'Continue TODO', result: '// src/todo.js\n' + 'z'.repeat(900) },
];

const flush = () => new Promise((r) => setTimeout(r, 5));
V2.clearShadowLog();
V2.epochLogger.clear();

let total = 0, syncSum = 0, syncMax = 0;
const perLayerSum = { system: 0, tools: 0, projectMd: 0, summary: 0, scratchpad: 0, retrieved: 0, history: 0, dynamic: 0, userMessage: 0 };
let strippedTokensSum = 0;
const perTask = [];

for (const task of TASKS) {
  V2.setProjectMdProvider(() => task.projectMd);
  const before = V2.exportShadowLog().length;
  const history = [];
  let taskSyncMax = 0;
  for (let step = 0; step < 5; step++) {
    const sysMsgs = [{ role: 'system', content: 'You are Space Diver.' }];
    if (task.runtimeGraph) sysMsgs.push({ role: 'system', content: V2.GRAPH_MEMORY_MARKER + '\n- [2026-05-0' + (step + 1) + ' 09:00] earlier work step ' + step });
    const messages = [...sysMsgs, ...history, { role: 'user', content: task.prompt }];
    const payload = { messages, tools: TOOLS, model: 'claude-haiku-5-5', provider: 'anthropic', mode: 'build', runtimeGraph: task.runtimeGraph };

    const t0 = performance.now();
    V2.shadow(payload);
    const t1 = performance.now();
    const syncMs = t1 - t0;
    syncSum += syncMs; if (syncMs > syncMax) syncMax = syncMs; if (syncMs > taskSyncMax) taskSyncMax = syncMs;

    await flush();
    total++;
    history.push({ role: 'assistant', content: 'ok' });
    history.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'id' + step, content: task.result }] });
  }
  const after = V2.exportShadowLog().length;
  perTask.push({ id: task.id, entries: after - before, syncMaxMs: taskSyncMax.toFixed(3) });
}

await flush();
const log = V2.exportShadowLog();
const epochEntries = log.filter((e) => e.epochHash);
const bugCount = epochEntries.filter((e) => e.epochCause === 'BUG-UNATTRIBUTED').length;
const transitions = epochEntries.filter((e) => e.epochCause).map((e) => e.epochCause);
for (const e of epochEntries) for (const k of Object.keys(perLayerSum)) perLayerSum[k] += (e.diffPerLayer[k] || 0);
for (const e of epochEntries) strippedTokensSum += (e.strippedTokens || 0);

console.log('=== P2 GOLDEN-SET SHADOW RUN (25 calls, ESTIMATED tokens, no network) ===');
console.log('calls executed:', total);
console.log('epoch-log entries:', epochEntries.length, '/ 25  (completeness ' + (epochEntries.length >= 25 ? '25/25' : epochEntries.length + '/25') + ')');
console.log('BUG-UNATTRIBUTED count:', bugCount, '(target 0)');
console.log('epoch transitions:', transitions.length, transitions.length ? ('-> ' + transitions.join(', ')) : '(none)');
console.log('sync snapshot time per call (ms): avg=' + (syncSum / total).toFixed(4) + '  max=' + syncMax.toFixed(4));
console.log('per-task entries / syncMaxMs:');
for (const t of perTask) console.log('  ' + t.id.padEnd(18) + ' entries=' + t.entries + '  syncMaxMs=' + t.syncMaxMs);
console.log('per-layer diff (SUM over 25 calls; v2 - legacy, ESTIMATED tokens):');
for (const k of Object.keys(perLayerSum)) console.log('  ' + k.padEnd(12) + (perLayerSum[k] >= 0 ? '+' : '') + perLayerSum[k]);
console.log('  ' + 'stripped'.padEnd(12) + (strippedTokensSum >= 0 ? '+' : '') + strippedTokensSum + '  (tokens removed from v2 system layer, e.g. dated continuum memory; NOT a saving claim)');