import type { JestNativeMatchers } from './dist/matchers/types';
import type { ReactNativeTestingOptions } from './runners/options';

export type { ReactNativeTestingOptions };

/**
 * Prepares Bun to run React Native tests, with the mocks from the Jest preset of React Native. Call it
 * in a preload file.
 *
 * @beta
 */
export function setupReactNativeTesting(options?: ReactNativeTestingOptions): void;

declare module 'bun:test' {
  interface Matchers<T = unknown> extends JestNativeMatchers<void> {}
}
