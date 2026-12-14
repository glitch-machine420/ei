import { runEval } from '../src/eval.js';
import { runGate } from '../src/gate.js';
import { buildMatrix } from '../src/invariant-matrix.js';

const started = Date.now();
const { metrics } = runEval();
const matrix = buildMatrix(new URL('../../../scripts/testing/think-tank/', import.meta.url).pathname);
const gate = runGate({ metrics, baseline: { rmr: metrics.rmr }, matrix });
const elapsed = Date.now() - started;

console.log(`[tt:gate] eval+matrix+gate in ${elapsed} ms (< 300000 ms required)`);
console.log(`[tt:gate] matrix missing: ${matrix.missing.length ? matrix.missing.join(',') : '(none)'}`);
console.log(`[tt:gate] overhead ${(metrics.overhead * 100).toFixed(2)}% | RMR ${metrics.rmr.toFixed(3)} | convene ${(metrics.conveneRate * 100).toFixed(1)}%`);
if (gate.ok) {
  console.log('[tt:gate] PASS');
  process.exit(0);
}
console.log('[tt:gate] FAIL');
for (const f of gate.failures) console.log('  - ' + f);
process.exit(1);