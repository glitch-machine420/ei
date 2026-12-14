import { defineConfig } from 'vitest/config';

/**
 * Sealed-set runs only. npm test does NOT include this directory; the only way
 * to execute a sealed set is `scripts/holdout.sh <ledger-id> <set>`, which
 * writes a consumed marker containing the set's sha256 and refuses a second run.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['holdout/**/*.test.ts'],
  },
});
