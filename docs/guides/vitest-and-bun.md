# Vitest and Bun

> [!WARNING] Beta
> Support for Vitest and Bun is in beta. The setup can change in a minor release. For full support, use Jest with the React Native preset.

RNTL can run your tests in [Vitest](https://vitest.dev/) and [`bun test`](https://bun.com/docs/test). It loads React Native with the same mocks as the React Native Jest preset, so you don't need Jest.

## Requirements

- Vitest 4 or later with Node.js 22.15 or later, or Bun 1.5 or later.
- `vite`, if you use Vitest and your package manager does not install peer dependencies.
- `@babel/core` 7 and `@react-native/babel-preset`. Babel 8 does not work. New React Native projects already have them. In Expo projects, install them.
- `@react-native/jest-preset` for React Native 0.85 or later. The mocks are in this package. Older versions have them in `react-native`.

Use the same version of `react-native`, `@react-native/babel-preset` and `@react-native/jest-preset`.

## Set up Vitest

Add the plugin to your Vitest config:

```ts title=vitest.config.ts
import { reactNativeTesting } from '@testing-library/react-native/vitest';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [reactNativeTesting()],
});
```

If you run Vitest with `--configLoader native`, import from `@testing-library/react-native/vitest.js`.

## Set up Bun

Create a setup file:

```ts title=bun-setup.ts
import { setupReactNativeTesting } from '@testing-library/react-native/bun';

setupReactNativeTesting();
```

Then load it before your tests:

```toml title=bunfig.toml
[test]
preload = ["./bun-setup.ts"]
```

Run the tests with `bun test --parallel` or `bun test --isolate`. Both give each test file its own globals and modules, as Jest does. Without them, all files share these, so a change that one file does not restore, such as another `Platform.OS`, stays active in the next files.

## Write a test

Tests are the same as in Jest, but the mock functions come from your test runner:

```tsx
import { render, screen, userEvent } from '@testing-library/react-native';
import { expect, test, vi } from 'vitest'; // or `import { expect, mock, test } from 'bun:test'`

test('calls onPress', async () => {
  const onPress = vi.fn(); // or `mock()`
  await render(<SaveButton onPress={onPress} />);

  await userEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(onPress).toHaveBeenCalled();
});
```

The [Jest matchers](../api/jest-matchers.md) and automatic cleanup work without more setup. TypeScript gets the matcher types from the file that imports `@testing-library/react-native/vitest` or `@testing-library/react-native/bun`, so include that file in your `tsconfig.json`.

## Options

`reactNativeTesting()` and `setupReactNativeTesting()` have the same options:

- `platform`: `'ios'` (default) or `'android'`. It sets `Platform.OS` and selects files such as `Button.android.tsx`.
- `jestSetupFiles`: Jest setup files of React Native packages, or your own files that call `jest.mock()`.
- `jestResolver`: Jest resolver of a package that needs one.
- `packages`: more packages to load as React Native packages. RNTL finds each installed package with a peer dependency on `react-native`, so you rarely need this option.

For example, this is the setup for React Native Reanimated and React Native Gesture Handler:

```ts
reactNativeTesting({
  jestResolver: 'react-native-reanimated/jest/resolver',
  jestSetupFiles: ['react-native-gesture-handler/jestSetup'],
});
```

## Mock a part of React Native

To replace one function in a test, use `vi.spyOn()`, for example `vi.spyOn(Alert, 'alert')`. It works in both runners.

In Vitest, `vi.mock('react-native')` can replace an export. Copy the property descriptors, not the values: React Native loads each export when you read it, and some of them need a native module that tests do not have.

```ts
vi.mock('react-native', async (importOriginal) => {
  const { default: actual } = await importOriginal<{ default: object }>();
  return Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(actual),
      useWindowDimensions: { value: () => ({ width: 320, height: 480 }) },
    },
  );
});
```

This mock changes only what your own code imports.

## Limitations

- Mock the modules that packages import in a file from `jestSetupFiles`, with `jest.mock()`. These mocks apply to your own code and to React Native packages. `vi.mock()` and `mock.module()` in a test file change only what your own code imports. Vitest has the same limitation for all packages in `node_modules`.
- In Vitest, a file from `jestSetupFiles` gets its own copy of the modules in your project. To change the state of such a module before the tests, import it in a file from the `setupFiles` option of Vitest.
- In `jestSetupFiles`, the `jest` object has the functions of your test runner, and `mock()`, `requireActual()` and `requireMock()`. Other Jest functions are not available.
- In Bun, a helper with `jest.mock()` works if a file from `jestSetupFiles` imports it with a relative path. If it is imported in another way, `jest.mock()` in it is the function of Bun, which does not apply to React Native packages, and a helper that also has `import` statements can fail with `ERR_REQUIRE_ASYNC_MODULE`.
- In Vitest, the files of your project that `jestSetupFiles` import load separately from your tests. They do not share module state, such as a store, with the same files that your tests import.
- In Vitest, `jest.requireActual()` of a file in your project loads that file and its relative imports separately from your tests. They do not share module state, such as a store or a context, with the same files that your tests import.
- In Bun, an import through a `paths` alias from `tsconfig.json` does not select platform files such as `Button.ios.tsx`. Use a relative path for these files.
- Your test runner compiles your own code, not Babel. Flow syntax and the Babel plugins from your config do not work there. For example, `useAnimatedStyle()` from React Native Reanimated needs its dependency array, because its Babel plugin does not add the dependencies.
- In Vitest, the `vmThreads` and `vmForks` pools are not supported.
- With Vitest 4, TypeScript needs `skipLibCheck: true`. The default config of React Native projects has it.
- The `jest-expo` preset is not supported. Expo projects can use the setup on this page, but packages that need the native modules of Expo, such as `expo-constants`, throw an error when a test imports them. Mock these packages in a file from `jestSetupFiles`.
