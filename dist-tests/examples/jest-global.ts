import { vi } from 'vitest';

// The tests of the example apps use the `jest` global
Object.assign(globalThis, {
  jest: { ...vi, setTimeout: (testTimeout: number) => vi.setConfig({ testTimeout }) },
});
