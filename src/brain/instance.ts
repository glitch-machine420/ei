/**
 * The app's single brain instance.
 *
 * Consent is stored separately from the records so that turning recording off
 * does not delete what was already recorded, and turning it on does not imply
 * that anything was recorded while it was off.
 */

import { BrainStore, type ConsentState } from './store';

const CONSENT_KEY = 'ei.brain.consent';

export function brainConsent(): ConsentState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CONSENT_KEY) : null;
    return raw === 'granted' || raw === 'denied' ? raw : 'unset';
  } catch {
    return 'unset';
  }
}

export function setBrainConsent(value: ConsentState): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* storage unavailable: the in-memory store still works for this session */
  }
}

let store: BrainStore | null = null;

export function brain(): BrainStore {
  if (!store) store = new BrainStore({ consent: brainConsent });
  return store;
}

/** Test seam: drop the singleton so a test starts from a clean store. */
export function resetBrainForTests(): void {
  store = null;
}
