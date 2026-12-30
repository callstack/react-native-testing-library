export type ReactNativeTestingOptions = {
  /**
   * Jest resolver of a package that needs one, such as `react-native-reanimated/jest/resolver`.
   */
  jestResolver?: string;

  /**
   * Jest setup files of React Native packages, such as `react-native-gesture-handler/jestSetup`.
   * They can use the `jest` object: `jest.mock()`, `jest.fn()`, `jest.requireActual()`. The mocks apply to
   * your own code and to React Native packages.
   */
  jestSetupFiles?: string[];

  /**
   * More packages to load as React Native packages. You need this only for packages that do not have
   * a peer dependency on `react-native`.
   */
  packages?: string[];

  /**
   * Platform that `Platform.OS` returns, and that selects files such as `Button.ios.tsx`.
   *
   * @default 'ios'
   */
  platform?: 'android' | 'ios';
};
