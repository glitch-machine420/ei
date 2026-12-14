/**
 * Sealed hold-out cases. This file is hashed into the ledger before the first
 * measurement and is not edited afterwards; the retriever is tuned only on the
 * tune set in seed.ts.
 */

import type { SeedCase } from './seed';

export const HOLDOUT_CASES: SeedCase[] = [
  { id: 'h01', query: 'why does every claim need a ledger row?', expect: ['evidence-ledger'] },
  { id: 'h02', query: 'what happens if I cancel a copy while the drive is unplugged?', expect: ['copy-cancel-flag'] },
  { id: 'h03', query: 'why is bridge logging turned off?', expect: ['bridge-logging-off'] },
  { id: 'h04', query: 'which provider endpoint proves a key works?', expect: ['models-get-only'] },
  { id: 'h05', query: 'why can a release build not talk http to localhost?', expect: ['release-cleartext', 'https-only'] },
  { id: 'h06', query: 'how do I know a phase is finished?', expect: ['one-phase-at-a-time', 'evidence-ledger'] },
  { id: 'h07', query: 'why is memory not injected into prompts yet?', expect: ['memory-recording-only'] },
  { id: 'h08', query: 'what stops a key from being committed?', expect: ['keys-never-in-files', 'keystore-keys'] },
  { id: 'h09', query: 'why did the file list show the entire phone?', expect: ['whole-documents-root'] },
  { id: 'h10', query: 'what is the rule for choosing a workspace root?', expect: ['broad-root'] },
];
