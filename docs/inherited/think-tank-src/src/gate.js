// Regression gate (spec §10.3 / P5). FAIL if:
//  - repeat-mistake rate worsens > 10% relative to baseline, or
//  - overhead exceeds the 8% target, or
//  - any invariant (INV-01..12) lacks a passing test.

export function runGate({ metrics, baseline, matrix } = {}) {
  const failures = [];
  if (!matrix || !matrix.ok) {
    failures.push('missing invariant tests: ' + ((matrix && matrix.missing) || []).join(','));
  }
  if (baseline && baseline.rmr > 0) {
    const rel = (metrics.rmr - baseline.rmr) / baseline.rmr;
    if (rel > 0.1) failures.push(`RMR worsened ${(rel * 100).toFixed(1)}% (>10% relative)`);
  }
  if (metrics.overhead > 0.08) failures.push(`overhead ${(metrics.overhead * 100).toFixed(2)}% exceeds 8% target`);
  return { ok: failures.length === 0, failures };
}