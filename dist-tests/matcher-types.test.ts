import type { JestNativeMatchers } from '@testing-library/react-native/dist/matchers/types';

// Internal path without a public contract, but projects on Vitest and Bun import it to type `expect`.
test('exposes matcher types', () => {
  const matchers: Partial<JestNativeMatchers<void>> = {};

  expect(matchers.toBeOnTheScreen).toBeUndefined();
  // @ts-expect-error Not a matcher. Fails if the published types resolve to `any`.
  expect(matchers.toBeUnknown).toBeUndefined();
});
