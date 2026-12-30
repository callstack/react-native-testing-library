import type { JestNativeMatchers } from './dist/matchers/types';
import type { ReactNativeOptions } from './runners/options';

export type { ReactNativeOptions };

/**
 * Prepares Bun to run React Native tests, with the mocks from the Jest preset of React Native. Call it
 * in a preload file.
 *
 * @beta
 */
export function setupReactNative(options?: ReactNativeOptions): void;

declare module 'bun:test' {
  interface Matchers<T = unknown> extends JestNativeMatchers<void> {}
}
