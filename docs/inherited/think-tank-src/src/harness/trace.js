// TraceRecorder / TraceReplayer (spec §9.3, G25 / INV-10).
// Replay is pure: it recomputes signatures, routing tier, and a metrics summary
// from a recorded trace. Same trace + config => identical metrics hash.

import { normalizeSignature, sigHash, fnv1a32 } from '../signature.js';

export function routeTier(riskScore) {
  if (riskScore <= 19) return 'reflex';
  if (riskScore <= 49) return 'lens';
  return 'convene';
}

export class TraceRecorder {
  constructor() {
    this.sessions = [];
  }

  record(session) {
    this.sessions.push(session);
    return session;
  }

  toJSON() {
    return JSON.stringify({ version: 1, sessions: this.sessions }, null, 2);
  }
}

export class TraceReplayer {
  constructor(config = {}) {
    this.config = config;
  }

  replay(trace) {
    const events = trace.sessions.flatMap((s) => s.events || []);
    const byKind = {};
    const bySig = {};
    const byTrust = {};
    const tiers = {};
    let signed = 0;
    for (const e of events) {
      const sig = normalizeSignature(e.signature);
      const h = sigHash(sig);
      if (typeof e.sig_hash === 'number' && e.sig_hash === h) signed += 1;
      byKind[e.kind] = (byKind[e.kind] || 0) + 1;
      bySig[h] = (bySig[h] || 0) + 1;
      byTrust[e.trust] = (byTrust[e.trust] || 0) + 1;
      const risk = this.config.riskOf ? this.config.riskOf(e) : 0;
      const tier = routeTier(risk);
      tiers[tier] = (tiers[tier] || 0) + 1;
    }
    const summary = {
      sessions: trace.sessions.length,
      events: events.length,
      signed,
      byKind,
      bySig,
      byTrust,
      tiers,
    };
    return { summary, hash: fnv1a32(JSON.stringify(summary)) };
  }
}