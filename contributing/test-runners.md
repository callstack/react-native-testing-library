# Vitest and Bun

RNTL supports Vitest and Bun as test runners. This support is in beta. The code is in `runners/`. It is plain JavaScript that ships without a build.

## Scope of the beta

The goal is that tests of an app or a library give the same result as in Jest with the preset of React Native. These items are in scope:

- React Native 0.78 or later, Vitest 4 or later, and Bun 1.5 or later.
- Packages with a peer dependency on `react-native`, and `jest.mock()`, `jest.requireActual()` and `jest.requireMock()` in their Jest setup files.
- `platform`, Jest resolvers, and the matchers.

These items are not in scope: the `jest-expo` preset (the guide shows a setup file for Expo instead), a Babel config of the project, Flow in project files, other functions of the `jest` object, and the VM pools of Vitest. If a report needs one of them, document the limit instead of adding code.

The setup can change in a minor release until the beta ends.

## Key concepts

- **`runtime.js`** does the work that Jest does for the React Native preset. It loads React Native, and the packages that depend on it, as CommonJS modules. It runs `jest/setup.js` from the React Native preset, so this repository has no copy of the mocks. If the setup fails, `installRuntime()` throws the same error for each later test file in the process.
- **`resolver.js`** finds files as Jest does: `.ios.js` files, and the `react-native` condition in package exports (`package-exports.js`). The runtime and the Vitest plugin use it.
- **`transform.js`** compiles files with Babel, and keeps the results in `node_modules/.cache/@testing-library/react-native`. `hoist-mocks.js` moves `jest.mock()` calls above the imports.
- **`mock-registry.js`** keeps all state of `jest.mock()`: the factories, the values and the virtual mocks.
- **`managed-packages.js`** selects the packages that the runtime loads: React Native, `@react-native/*`, and each package with a peer dependency on `react-native`. The test runner loads all other files, but the runtime selects the file if a package has a `react-native` condition or platform files, because the runner would select a different file than Jest.
- **`vitest.js`** and **`bun.js`** connect the runtime to the module system of the runner before the setup files run, so mocks also apply to the packages that a setup file imports. In Vitest, `vitest-setup.mjs` also registers the `jest.mock()` calls with `vi.doMock()`, because Vite can select another file for a package than the runtime. The runtime also loads the actual version of each mocked file, because the runner has only the mock. In Bun, it loads each helper of a setup file that calls `jest.mock()`, and the tests get the same copy. Vite parses JSX only in `.jsx` and `.tsx` files, so `vitest.js` compiles the JSX in the other `.js` files of the project with Babel.
- **`connect.js`** gives the library the timers, `expect` and hooks of the runner. The library reads them in `src/helpers/test-runner.ts`. In Jest nothing sets them, so the library uses the Jest globals.

## Tests

| Command                                        | What it does                                   |
| ---------------------------------------------- | ---------------------------------------------- |
| `pnpm test:vitest` / `pnpm test:bun`           | Run the tests in `src/`                        |
| `pnpm test:dist:vitest` / `pnpm test:dist:bun` | Test the built package. Run `pnpm build` first |

- `dist-tests/runners/app/` is a small app that tests the runtime: mocks, platforms, packages that throw, and parallel compilation with an empty cache.
- `node dist-tests/examples/run.mjs <basic|cookbook> <vitest|bun>` installs the packed library in a copy of an example app, and runs the tests of the app. For the cookbook, it uses the Expo setup file from the guide. Keep `jest-expo-setup.js` and the guide the same.
- `pnpm test:dist:vitest` runs the tests two times. Vitest caches transformed files in `node_modules/.vitest-cache`, so the second run finds problems that occur only with a full cache.
- The tests use the `jest` global. `runners/test-support/` supplies it for Vitest and Bun, and compares with the `.snap` files from Jest. These files are only for this repository and do not ship.
- Each command runs the tests with both [event systems](testing.md#event-systems), like the two projects in `jest.config.js`. Vitest has projects for this. Bun has a second config file, `bunfig.modern.toml`.
- Two test files apply only to Jest. `vitest.config.mts` and the `bunfig` files exclude them.
- `src/__tests__/auto-cleanup-skip.test.tsx` needs isolated test files, so it fails with plain `bun test`.
- A nightly job runs the tests with the latest Vitest and Bun, and with the latest, next and nightly versions of React Native.
- CI runs the tests with the newest and the oldest supported React Native version, because the mocks and the location of the preset changed between them.
