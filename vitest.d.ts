import type { Plugin } from 'vitest/config';

import type { JestNativeMatchers } from './dist/matchers/types';
import type { ReactNativeTestingOptions } from './runners/options';

export type { ReactNativeTestingOptions };

/**
 * Vitest plugin that runs React Native tests, with the mocks from the Jest preset of React Native.
 *
 * @beta
 */
export function reactNativeTesting(options?: ReactNativeTestingOptions): Plugin;

declare module 'vitest' {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends JestNativeMatchers<R> {}
}
