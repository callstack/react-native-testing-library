import { defineConfig } from 'vitest/config';

import { reactNativeTesting } from '../../../vitest.js';

export default defineConfig({
  plugins: [
    reactNativeTesting({
      jestSetupFiles: ['./jest-setup.js', './jest-setup-imports.ts', './jest-setup-globals.ts'],
      platform: process.env.TEST_PLATFORM as 'android' | undefined,
    }),
  ],
  test: {
    exclude: ['*.bun.test.ts'],
    globals: true,
    include: ['*.test.{ts,tsx}'],
    // Threads share a process id, so they show problems with parallel writes to the cache
    pool: 'threads',
  },
});
