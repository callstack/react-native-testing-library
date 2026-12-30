'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { plugin, semver } = require('bun');
const {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
  test,
  vi,
} = require('bun:test');

const { plugins: snapshotPlugins } = require('pretty-format');

const { connectTestRunner } = require('./connect.js');
const { findReactNativePackages, getManagedFilesPattern } = require('./managed-packages.js');
const { ASSET_PATTERN, isFile } = require('./resolver.js');
const { INSTALLATION_KEY, installRuntime } = require('./runtime.js');

// Its exports include `screen`, which changes with each `render()`
const libraryPattern = new RegExp(
  `^${escapeRegExp(path.resolve(__dirname, '..'))}[\\\\/](?:dist[\\\\/](?:index|pure)|pure)\\.js$`,
);
// For mocks that cannot use the path of the file: Bun keeps the first module that it gets for a path, so
// an incomplete mock needs another path, and a virtual mock has no file
const MOCK_NAMESPACE = 'rntl-mock';
const facades = (globalThis.__RNTL_BUN_FACADES__ ??= new Map());
const screenListeners = (globalThis.__RNTL_BUN_SCREEN_LISTENERS__ ??= new Set());

function setupReactNativeTesting({
  jestResolver,
  jestSetupFiles = [],
  packages: extraPackages = [],
  platform = 'ios',
} = {}) {
  if (!semver.satisfies(Bun.version, '>=1.5.0')) {
    throw new Error(
      `React Native Testing Library needs Bun 1.5.0 or later, but this is ${Bun.version}.`,
    );
  }

  // Print the result of `toJSON()` as JSX, as Jest and Vitest do
  expect.addSnapshotSerializer(snapshotPlugins.ReactTestComponent);

  // The preset of React Native implements `requestAnimationFrame` with `setTimeout`. If Bun also fakes
  // it, animations end later than in Jest.
  for (const timers of [jest, vi]) {
    const { useFakeTimers } = timers;
    timers.useFakeTimers = (options) =>
      useFakeTimers.call(timers, {
        doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
        ...options,
      });
  }

  connectTestRunner({
    advanceTimersByTime: (ms) => void jest.advanceTimersByTime(ms),
    async advanceTimersByTimeAsync(ms) {
      // The test can go back to real timers before this line runs
      if (jest.isFakeTimers()) {
        await jest.advanceTimersByTimeAsync(ms);
      }
    },
    afterAll,
    afterEach,
    beforeAll,
    expect,
    isFakeTimers: () => jest.isFakeTimers(),
    onScreenChange: () => screenListeners.forEach((listener) => listener()),
  });

  const packages = [...findReactNativePackages(process.cwd()), ...extraPackages];
  installRuntime({
    connectModules: (runtime) => registerPlugin(runtime, packages),
    globals: { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, test },
    jest,
    jestResolver,
    jestSetupFiles,
    onMock: registerRuntimeFile,
    packages,
    platform,
    shouldLoadProjectFile: createMockHelperCheck(),
  });
}

function registerPlugin(runtime, packages) {
  plugin({
    name: '@testing-library/react-native',
    setup(build) {
      build.onResolve({ filter: /.*/ }, ({ importer, path: request }) => {
        const filename =
          importer &&
          (runtime.resolvePendingMock(request, importer) ??
            runtime.resolveVirtualMock(request, importer));
        return filename ? { namespace: MOCK_NAMESPACE, path: filename } : undefined;
      });
      // `require` inside the packages must get the same file, or there are two copies of a package
      build.onResolve({ filter: /^[^./]/ }, ({ importer, path: request }) => {
        const filename = importer && runtime.resolve(request, importer);
        return filename ? { path: filename } : undefined;
      });
      build.onResolve({ filter: /^\.\.?(\/|$)/ }, ({ importer, path: request }) => {
        const filename = importer.includes('node_modules')
          ? undefined
          : runtime.resolvePlatformFile(path.join(path.dirname(importer), request));
        return filename ? { path: filename } : undefined;
      });
      build.onLoad({ filter: ASSET_PATTERN }, ({ path: filename }) => ({
        contents: `const m = ${JSON.stringify(runtime.load(filename))}; export { m as default, m as 'module.exports' };`,
        loader: 'js',
      }));
      build.onLoad({ filter: getManagedFilesPattern(packages) }, ({ path: filename }) =>
        createFacade(filename, runtime.load(filename)),
      );
      build.onLoad({ filter: /.*/, namespace: MOCK_NAMESPACE }, ({ path: filename }) =>
        createFacade(filename, runtime.load(filename)),
      );
      build.onLoad({ filter: libraryPattern }, ({ path: filename }) =>
        createFacade(filename, runtime.loadCompiled(filename), { hasLiveScreen: true }),
      );
    },
  });
}

/**
 * Bun loads most project files that a setup file imports. But in a helper that calls `jest.mock()`, it
 * applies its own `jest.mock()`, and cannot `require()` the helper if it also has `import`.
 */
function createMockHelperCheck() {
  const mockHelpers = new Set();

  return (filename) => {
    if (!mockHelpers.has(filename) && callsJestMock(filename)) {
      mockHelpers.add(filename);
      // The tests that import the helper must get the same copy
      registerRuntimeFile(filename);
    }
    return mockHelpers.has(filename);
  };
}

function callsJestMock(filename) {
  return isFile(filename) && /\bjest\.mock\(/.test(fs.readFileSync(filename, 'utf8'));
}

/** Makes Bun get a file from the runtime, although Bun can load the file itself. */
function registerRuntimeFile(filename) {
  plugin({
    name: '@testing-library/react-native/file',
    setup(build) {
      build.onLoad({ filter: new RegExp(`^${escapeRegExp(filename)}$`) }, () =>
        createFacade(filename, globalThis[INSTALLATION_KEY].runtime.load(filename)),
      );
    },
  });
}

/**
 * Bun reads all exports of a CommonJS module once, when an ES module imports it. This function
 * creates an ES module for two cases where that is a problem:
 *
 * - React Native has lazy exports: some print a deprecation warning when you read them, and some need
 *   a native module that tests do not have. The facade hides these warnings, and exports `undefined`
 *   if the read fails. For other packages, it reports the failed read, because the import that fails in
 *   Jest does not fail here.
 * - The library changes its `screen` export. The facade updates it.
 */
function createFacade(filename, exports, { hasLiveScreen = false } = {}) {
  // A mock factory can return any value, also `undefined`
  const names = Object.keys(exports ?? {}).filter(
    (name) => name !== 'default' && name !== 'module.exports',
  );
  const facade = { exports, values: readExports(filename, exports, names) };
  facades.set(filename, facade);

  return {
    loader: 'js',
    contents: [
      `const facade = globalThis.__RNTL_BUN_FACADES__.get(${JSON.stringify(filename)});`,
      'const m = facade.exports;',
      'export default m?.__esModule ? m.default : m;',
      ...names.map((name, index) => {
        // A mock can have keys that are not identifiers, such as the indexes of an array
        const key = JSON.stringify(name);
        return `let e${index} = facade.values[${key}]; export { e${index} as ${key} };`;
      }),
      hasLiveScreen
        ? `globalThis.__RNTL_BUN_SCREEN_LISTENERS__.add(() => { e${names.indexOf('screen')} = m.screen; });`
        : '',
      `export { m as 'module.exports' };`,
    ].join('\n'),
  };
}

function readExports(filename, exports, names) {
  if (filename !== path.join(globalThis[INSTALLATION_KEY].runtime.reactNativeRoot, 'index.js')) {
    return readEach(exports, names, (name, error) => {
      console.error(`Cannot read the export "${name}" of ${filename}, so it is undefined.`, error);
    });
  }

  const { warn } = console;
  console.warn = () => {};
  try {
    return readEach(exports, names, () => {});
  } finally {
    console.warn = warn;
  }
}

function readEach(exports, names, onError) {
  const values = {};
  for (const name of names) {
    try {
      values[name] = exports[name];
    } catch (error) {
      onError(name, error);
    }
  }
  return values;
}

function escapeRegExp(text) {
  return text.replaceAll(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

module.exports = { setupReactNativeTesting };
