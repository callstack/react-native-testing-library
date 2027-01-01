import { defineConfig } from 'vitest/config';

import { reactNativeTesting } from './vitest.js';

const setupFiles = ['./runners/test-support/jest-global-vitest.ts', './jest-setup.ts'];

export default defineConfig({
  plugins: [reactNativeTesting()],
  test: {
    // The same two projects as in `jest.config.js`
    projects: [
      { extends: true, test: { name: 'legacy', setupFiles } },
      {
        extends: true,
        test: { name: 'modern', setupFiles: [...setupFiles, './jest-setup-modern.ts'] },
      },
    ],
    clearMocks: true,
    // These tests apply only to Jest: its global types, and the timers that the library finds without
    // help from a setup file
    exclude: [
      'src/helpers/__tests__/timers-polyfill.test.ts',
      'src/matchers/__tests__/jest-globals-types.test.tsx',
    ],
    globals: true,
    include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
    // `jest-global-vitest.ts` compares with the `.snap` files from Jest, so Vitest must not use them
    resolveSnapshotPath: (testPath, extension) => `${testPath}.vitest${extension}`,
    snapshotSerializers: [
      './runners/test-support/jest-snapshot-format.ts',
      './runners/test-support/event-snapshot-format.ts',
    ],
    testTimeout: 60000,
  },
});
