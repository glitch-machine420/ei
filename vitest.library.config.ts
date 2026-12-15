import { defineConfig } from 'vitest/config';

/**
 * Library retrieval measurement only (E4b T5). npm test does NOT include this
 * directory; the sealed set is run once through scripts/library-measure.sh,
 * which writes a consumed marker containing the sealed file's sha256 first.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['holdout/library-measure.test.ts'],
  },
});
