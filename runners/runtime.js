'use strict';

const fs = require('node:fs');
const nodeModule = require('node:module');
const path = require('node:path');
const vm = require('node:vm');

const { automock, createMockRegistry } = require('./mock-registry.js');
const {
  ASSET_PATTERN,
  createResolver,
  findReactNativeRoot,
  isAsset,
  isFile,
} = require('./resolver.js');
const { createTransform } = require('./transform.js');

const RUNTIME_KEY = Symbol.for('@testing-library/react-native/runtime');

/**
 * Loads React Native, and the packages built on it, as CommonJS modules in Node or Bun.
 *
 * It does the work that the Jest preset of React Native gets from Jest: strip Flow, resolve
 * `.ios.js` files, and replace native modules with the mocks from the same preset.
 *
 * `connectModules` connects the runtime to the module system of the runner, before a setup file imports a
 * package.
 */
function installRuntime(options) {
  const installed = globalThis[RUNTIME_KEY];
  if (installed) {
    // The runner can keep the globals after a failed setup, and then set up the next test file
    if (installed.setupFailure) {
      throw installed.setupFailure.error;
    }
    return installed;
  }

  const runtime = createRuntime(options);
  // The connected modules and the setup files already use it
  globalThis[RUNTIME_KEY] = runtime;
  try {
    options.connectModules(runtime);
    runtime.runSetupFiles();
  } catch (error) {
    runtime.setupFailure = { error };
    throw error;
  }
  return runtime;
}

function createRuntime({
  globals,
  jest: runnerJest,
  jestResolver,
  jestSetupFiles = [],
  // Node.js cannot load all source files of the project: it does not find `./api.ts` for `./api`
  loadProjectFiles = false,
  // Tells the runner about a file that it can load itself, but must get from the runtime
  onRuntimeFile,
  packages = [],
  platform = 'ios',
  projectRoot = process.cwd(),
}) {
  const projectRequire = nodeModule.createRequire(path.join(projectRoot, 'package.json'));
  const reactNativeRoot = findReactNativeRoot(projectRoot);
  const transform = createTransform(projectRequire, projectRoot);
  const resolver = createResolver({ jestResolver, packages, platform, projectRoot });

  const moduleCache = new Map();
  const mocks = createMockRegistry({ projectRoot, resolver });
  const mockHelpers = new Set();
  const projectSetupFiles = new Set();

  function load(filename) {
    return mocks.has(filename) ? mocks.getValue(filename) : loadActual(filename);
  }

  /** Files that the runner must not select itself: see the resolver, and mocked files of any package. */
  function resolve(request, from) {
    const filename = resolver.resolveFilename(request, from) ?? mocks.resolveVirtual(request, from);
    return filename && (resolver.isReactNativeFile(filename) || mocks.has(filename))
      ? filename
      : undefined;
  }

  /**
   * Relative imports of a project file that the runtime loads itself. Bun loads most of these files,
   * but in a helper of a setup file it applies its own `jest.mock()`, and cannot `require()` the
   * helper if it also has `import`.
   */
  function resolveProjectFile(request, from) {
    if (!request.startsWith('.') || !isProjectFile(from)) {
      return undefined;
    }
    const filename = resolver.resolveFilename(request, from);
    if (loadProjectFiles) {
      return filename;
    }
    if (
      filename &&
      !mockHelpers.has(filename) &&
      isProjectFile(filename) &&
      callsJestMock(filename)
    ) {
      mockHelpers.add(filename);
      // The tests that import the helper must get the same copy
      onRuntimeFile(filename, runtime);
    }
    return mockHelpers.has(filename) ? filename : undefined;
  }

  function loadActual(filename) {
    // The runner has only the mock of a mocked file
    return resolver.isManaged(filename) ||
      isAsset(filename) ||
      mocks.has(filename) ||
      mockHelpers.has(filename) ||
      (loadProjectFiles && isProjectFile(filename))
      ? loadModule(filename, transform)
      : nodeModule.createRequire(filename)(filename);
  }

  /** Loads a file that is not part of a managed package, and does not need Babel. */
  function loadCompiled(filename) {
    return loadModule(filename, (file) => fs.readFileSync(file, 'utf8'));
  }

  function loadModule(filename, getCode) {
    const cached = moduleCache.get(filename);
    if (cached) {
      return cached.exports;
    }

    const module = { exports: {}, filename, id: filename, loaded: false };
    moduleCache.set(filename, module);
    try {
      evaluate(module, getCode);
    } catch (error) {
      moduleCache.delete(filename);
      throw error;
    }
    module.loaded = true;
    return module.exports;
  }

  function evaluate(module, getCode) {
    const { filename } = module;
    if (filename.endsWith('.json')) {
      module.exports = JSON.parse(fs.readFileSync(filename, 'utf8'));
      return;
    }
    if (isAsset(filename)) {
      // Same value as `assetFileTransformer.js` in the Jest preset
      const testUri = path.relative(path.join(reactNativeRoot, 'jest'), filename);
      module.exports = { testUri: testUri.replaceAll('\\', '/') };
      return;
    }

    const wrapper = vm.runInThisContext(
      `(function (exports, require, module, __filename, __dirname, jest) {${getCode(filename)}\n})`,
      { filename },
    );
    const require = createRequire(filename);
    const jest = createJestObject(filename);
    wrapper.call(
      module.exports,
      module.exports,
      require,
      module,
      filename,
      path.dirname(filename),
      jest,
    );
  }

  function createRequire(from, loadFile = load) {
    const nativeRequire = nodeModule.createRequire(from);
    const require = (request) => {
      // Mocks in some packages import this package, but it throws outside of Jest
      if (request === '@jest/globals') {
        return { ...globals, jest: createJestObject(from) };
      }
      const filename = resolve(request, from) ?? resolveProjectFile(request, from);
      return filename ? loadFile(filename) : nativeRequire(request);
    };
    require.resolve = (request) => resolve(request, from) ?? nativeRequire.resolve(request);
    return require;
  }

  // The part of the `jest` object that setup files and mocks of React Native packages use
  function createJestObject(from) {
    const require = createRequire(from);
    const requireActual = createRequire(from, loadActual);
    const jest = {
      ...runnerJest,
      now: () => Date.now(),
      requireActual,
      requireMock: require,
      mock(request, factory, options) {
        const filename = mocks.add({
          createDefaultMock: (file) => automock(loadActual(file), runnerJest.fn),
          factory,
          from,
          isVirtual: options?.virtual,
          request,
        });
        if (filename) {
          onRuntimeFile?.(filename, runtime);
        } else if (projectSetupFiles.has(from)) {
          throw new Error(
            `Cannot mock "${request}" in ${from}: the module is not installed, or it is a part of Node.js.`,
          );
        }
        return jest;
      },
    };
    return jest;
  }

  function runSetupFiles() {
    const { performance } = globalThis;
    runtime.require(resolvePresetSetup(projectRequire, reactNativeRoot));
    // The preset replaces `performance`, but `fetch` in Node.js calls this method. In Jest, `fetch` uses the
    // globals outside of the test environment.
    if (performance.markResourceTiming) {
      Object.defineProperty(globalThis.performance, 'markResourceTiming', {
        configurable: true,
        value: performance.markResourceTiming.bind(performance),
        writable: true,
      });
    }
    for (const setupFile of jestSetupFiles) {
      const filename = runtime.require.resolve(setupFile);
      // A setup file of the project also gets the `jest` object, so it can mock packages
      projectSetupFiles.add(filename);
      loadModule(filename, transform);
    }
  }

  const runtime = {
    assetPattern: ASSET_PATTERN,
    getRunnerMocks: mocks.getRunnerCalls,
    isManaged: (filename) => resolver.isManaged(filename) || mocks.has(filename),
    isMocked: (filename) => mocks.has(filename),
    load,
    loadCompiled,
    reactNativeRoot,
    require: createRequire(path.join(projectRoot, 'package.json')),
    requireActual: createRequire(path.join(projectRoot, 'package.json'), loadActual),
    resolve,
    resolvePendingMock: mocks.resolvePending,
    resolvePlatformFile: resolver.resolvePlatformFile,
    resolveVirtualMock: mocks.resolveVirtual,
    runSetupFiles,
  };
  return runtime;
}

function resolvePresetSetup(projectRequire, reactNativeRoot) {
  // Before the preset became a separate package, it was a part of `react-native`
  const setupFile = path.join(reactNativeRoot, 'jest/setup.js');
  if (isFile(setupFile)) {
    return setupFile;
  }
  return path.join(
    path.dirname(projectRequire.resolve('@react-native/jest-preset/package.json')),
    'jest/setup.js',
  );
}

function isProjectFile(filename) {
  return !/[\\/]node_modules[\\/]/.test(filename);
}

function callsJestMock(filename) {
  return isFile(filename) && /\bjest\.mock\(/.test(fs.readFileSync(filename, 'utf8'));
}

module.exports = { installRuntime, RUNTIME_KEY };
