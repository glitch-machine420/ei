import { mkdirSync, writeFileSync } from 'node:fs';
import { runEval } from '../src/eval.js';

const started = Date.now();
const { markdown } = runEval();
const dir = new URL('../../../../docs/think_tank/reports/', import.meta.url);
mkdirSync(dir, { recursive: true });
const date = new Date().toISOString().slice(0, 10);
const file = new URL(`metrics_${date}.md`, dir);
writeFileSync(file, markdown);
console.log(markdown);
console.log(`\n[tt:eval] wrote ${file.pathname} in ${Date.now() - started} ms`);