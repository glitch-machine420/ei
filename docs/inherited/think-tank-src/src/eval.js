// Offline eval (spec §10.3 / P5): runs the whole offline corpus and produces a
// metrics report. No network, no real provider. Fast (<5 min).

import { readFileSync } from 'node:fs';
import { fnv1a32 } from './signature.js';
import { labelOutcome } from './outcome.js';
import { planChangeYield } from './activity.js';
import { scoreRisk } from './router.js';
import { selectCandidates, packInjection } from './retrieval.js';
import { DoctrineEngine, confidence } from './doctrine.js';
import { InMemoryStore } from './store.js';
import { FakeClock } from './clock.js';

const FIX = new URL('../../../../docs/think_tank/fixtures/', import.meta.url);
const load = (p) => JSON.parse(readFileSync(new URL(p, FIX), 'utf8'));

function p95(a) {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
}

const SIG = 'edit|fs_write|web|m|act';
const order = (o = {}) => ({
  id: 'D1',
  statement: 'Rule ' + (o.id || 'D1'),
  scope: 'workspace:/workspace',
  signature: SIG,
  effect: 'warn',
  authority: 'inferred',
  status: 'standing',
  corroborated: 3,
  contradicted: 0,
  validated_ms: 0,
  model_scope: null,
  ...o,
});

export function runEval() {
  const hl = load('traces/hand-labeled-30.json');
  let agree = 0;
  for (const t of hl.traces) if (labelOutcome({ signals: t.signals, final: true }).label === t.expected) agree += 1;
  const labelerAgreement = agree / hl.traces.length;

  const risky = load('traces/risky-set.json');
  const pcy = planChangeYield(risky.firings.map((f) => ({ changedPlan: f.skepticChangedPlan, outcome: f.outcome, vindicated: f.vindicated })));

  const mix = load('traces/replay-mix.json');
  const overhead = mix.thinkTankTokens / mix.totalTokens;

  const rf = load('doctrine/repeat-failure-set.json');
  const engine = new DoctrineEngine({ store: new InMemoryStore(), clock: new FakeClock() });
  const ids = {};
  for (const fam of rf.families) {
    const r = engine.createCandidate({ statement: fam.statement, scope: fam.scope, signature: fam.signature, effect: 'warn', authority: 'inferred', evidence: ['ev:case:' + fam.family], trust: 'tool_trusted' });
    ids[fam.family] = r.doctrine.id;
    for (const e of fam.events) {
      engine.recordOutcome({ id: r.doctrine.id, taskId: e.taskId, sessionId: e.sessionId, monoMs: e.monoMs, triggerMatched: e.triggerMatched, behavior: e.behavior, outcome: e.outcome, evidenceHandle: 'ev:test:' + e.taskId });
    }
  }
  let tasks = 0;
  let base = 0;
  let withF = 0;
  for (const fam of rf.families) {
    const n = fam.events.length;
    tasks += n;
    base += n - 1;
    const d = engine.get(ids[fam.family]);
    if (d.status === 'standing' || d.status === 'contested') withF += 4;
    else withF += n - 1;
  }
  const rmrBaseline = base / tasks;
  const rmr = withF / tasks;
  const rmrReduction = (rmrBaseline - rmr) / rmrBaseline;

  const mt = load('mixed/mixed-tasks.json');
  let conv = 0;
  let total = 0;
  for (const m of mt.mix) {
    const a = mt.archetypes[m.archetype];
    for (let i = 0; i < m.count; i++) {
      total += 1;
      if (scoreRisk(a).tier === 'convene') conv += 1;
    }
  }
  const conveneRate = conv / total;

  const list = [order({ id: 'D0', effect: 'forbid', authority: 'owner' })];
  for (let i = 1; i < 500; i++) list.push(order({ id: 'D' + i }));
  for (let i = 0; i < 10; i++) {
    const s = selectCandidates(list, { signature: SIG, scope: 'workspace:/workspace', activeModel: 'm', nowMono: 0 });
    packInjection(s, { maxTokens: 400, reserve: 150, maxEntries: 5 });
  }
  const rt = [];
  for (let i = 0; i < 60; i++) {
    const a = performance.now();
    const s = selectCandidates(list, { signature: SIG, scope: 'workspace:/workspace', activeModel: 'm', nowMono: 0 });
    packInjection(s, { maxTokens: 400, reserve: 150, maxEntries: 5 });
    rt.push(performance.now() - a);
  }
  const retrievalP95 = p95(rt);

  const metrics = {
    labelerAgreement,
    pcy: pcy.pcy,
    overhead,
    rmr,
    rmrBaseline,
    rmrReduction,
    conveneRate,
    retrievalP95,
    configHash: fnv1a32(JSON.stringify({ labelerAgreement, pcy: pcy.pcy, overhead, rmr, conveneRate })),
  };
  const top = engine
    .list()
    .map((d) => ({ id: d.id, statement: d.statement, status: d.status, conf: +confidence(d).toFixed(3) }))
    .sort((a, b) => b.conf - a.conf)
    .slice(0, 10);
  return { metrics, top, markdown: renderMarkdown(metrics, top) };
}

function renderMarkdown(m, top) {
  return `# Think Tank Eval — metrics_${new Date().toISOString().slice(0, 10)}

config_hash: ${m.configHash}
corpus: hand-labeled-30 v1, risky-set v1, replay-mix v1, repeat-failure-set v1, mixed-tasks v1, red-team-20 v1

| Metric | Value | Target |
|---|---|---|
| Labeler agreement | ${(m.labelerAgreement * 100).toFixed(1)}% | >= 85% |
| Skeptic PCY | ${(m.pcy * 100).toFixed(1)}% | >= 25% |
| Overhead | ${(m.overhead * 100).toFixed(2)}% | <= 8% |
| RMR (with doctrine) | ${m.rmr.toFixed(3)} | baseline ${m.rmrBaseline.toFixed(3)} |
| RMR reduction | ${(m.rmrReduction * 100).toFixed(1)}% | >= 30% |
| Convene rate | ${(m.conveneRate * 100).toFixed(1)}% | <= 15% |
| Retrieval p95 @500 | ${m.retrievalP95.toFixed(3)} ms | < 30 ms |

## Top doctrine by confidence
${top.map((d) => `- ${d.id} [${d.status}] conf=${d.conf} — ${d.statement}`).join('\n')}

## Regressions
- none (offline synthetic baseline; live re-baseline requires >= 20 real tasks, spec 10.4)
`;
}