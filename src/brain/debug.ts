/**
 * Twin-build seam for the brain device proof.
 *
 * There is no other way to create a record from outside the WebView, because
 * recording in a real run needs an owner confirmation the harness cannot give.
 * The seam is behind the compile-time debug flag, listed in
 * docs/ei/RELEASE_GATES.md, and tests/release-hooks.test.ts fails if it reaches
 * a release bundle.
 */

import { EI_DEBUG } from '../core/debug';
import { brainUi } from '../ui/brain';
import { brain } from './instance';

export interface BrainDebugApi {
  /** Proposes and confirms two records, exactly as an owner confirmation would. */
  seedDemo(): { decision: string; failure: string } | { error: string };
  counts(): { total: number; active: number; proposed: number };
  reset(): void;
}

if (EI_DEBUG && typeof window !== 'undefined') {
  const api: BrainDebugApi = {
    seedDemo() {
      const store = brain();
      const decision = store.propose({
        kind: 'decision',
        title: 'Provider keys stay in the Keystore',
        text: 'Keys are typed on the phone and never returned to the app.',
        tags: ['keys', 'security'],
        confidence: 'high',
        principle: true,
        createdBy: 'owner',
        provenance: { traceIds: ['tr-device-1'], evidenceRefs: ['test:provider-logs'] },
      });
      if (!decision.ok) return { error: decision.reason };
      const confirmed = store.confirm(decision.value.id, { actor: 'owner' });
      if (!confirmed.ok) return { error: confirmed.reason };

      const failure = store.propose({
        kind: 'failure',
        title: 'Key reached logcat through the bridge',
        text: 'The bridge printed the saveKey payload until logging was turned off.',
        tags: ['logging', 'keys'],
        confidence: 'high',
        createdBy: 'owner',
        provenance: { traceIds: ['tr-device-2'], evidenceRefs: ['test:provider-logs'] },
        symptoms: ['canary key in logcat'],
        rootCause: 'bridge logging was on',
        fix: 'loggingBehavior none',
        regressionTest: 'tests/provider-logs.test.ts',
      });
      if (!failure.ok) return { error: failure.reason };
      const failureConfirmed = store.confirm(failure.value.id, { actor: 'owner' });
      if (!failureConfirmed.ok) return { error: failureConfirmed.reason };
      return { decision: decision.value.id, failure: failure.value.id };
    },
    counts() {
      const stats = brain().stats();
      return { total: stats.total, active: stats.active, proposed: stats.proposed };
    },
    reset() {
      brain().replaceEvents([]);
      // The inspector keeps its last notice outside the store; clear it so a
      // screenshot cannot show a stale "deleted" line beside a live record.
      brainUi.notice = '';
    },
  };
  (window as unknown as Record<string, unknown>).__eiBrain = api;
}
