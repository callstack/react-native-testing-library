'use strict';

const fs = require('node:fs');
const nodeModule = require('node:module');
const path = require('node:path');
const vm = require('node:vm');

const { automock, createMockRegistry } = require('./mock-registry.js');
const { createResolver, findReactNativeRoot, isAsset, isFile } = require('./resolver.js');
const { createTransform } = require('./transform.js');

const INSTALLATION_KEY = Symbol.for('@testing-library/react-native/installation');
// For the code that the adapters generate
const RUNTIME_EXPRESSION = `globalThis[Symbol.for(${JSON.stringify(INSTALLATION_KEY.description)})].runtime`;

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
  const installed = globalThis[INSTALLATION_KEY];
  if (installed) {
    // The runner can keep the globals after a failed setup, and then set up the next test file
    if (installed.setupFailure) {
      throw installed.setupFailure.error;
    }
    return installed.runtime;
  }

  const { runSetupFiles, runtime } = createRuntime(options);
  const installation = { runtime, setupFailure: undefined };
  // The connected modules and the setup files already use it
  globalThis[INSTALLATION_KEY] = installation;
  try {
    options.connectModules(runtime);
    runSetupFiles();
  } catch (error) {
    installation.setupFailure = { error };
    throw error;
  }
  return runtime;
}

function createRuntime({
  globals,
  jest: runnerJest,
  jestResolver,
  jestSetupFiles = [],
  // Tells the runner about a mocked file, which it can also load itself
  onMock,
  packages = [],
  platform = 'ios',
  projectRoot = process.cwd(),
  // Selects the project files that the runner cannot load when a setup file imports them
  shouldLoadProjectFile,
}) {
  const projectRequire = nodeModule.createRequire(path.join(projectRoot, 'package.json'));
  const reactNativeRoot = findReactNativeRoot(projectRoot);
  const transform = createTransform(projectRequire, projectRoot);
  const resolver = createResolver({ jestResolver, packages, platform, projectRoot });

  const moduleCache = new Map();
  const mocks = createMockRegistry({ projectRoot, resolver });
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

  /** Finds a relative import of a project file that the runner cannot load for a setup file. */
  function resolveProjectFile(request, from) {
    if (!request.startsWith('.') || !isProjectFile(from)) {
      return undefined;
    }
    const filename = resolver.resolveFilename(request, from);
    return filename && canLoadProjectFile(filename) ? filename : undefined;
  }

  function canLoadProjectFile(filename) {
    return isProjectFile(filename) && shouldLoadProjectFile(filename);
  }

  function loadActual(filename) {
    // The runner has only the mock of a mocked file
    return resolver.isManaged(filename) ||
      isAsset(filename) ||
      mocks.has(filename) ||
      canLoadProjectFile(filename)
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
    require.resolve = (request, options) =>
      (options?.paths ? undefined : resolve(request, from)) ??
      nativeRequire.resolve(request, options);
    return require;
  }

  // The part of the `jest` object that setup files and mocks of React Native packages use
  function createJestObject(from) {
    const require = createRequire(from);
    const requireActual = createRequire(from, loadActual);
    const mock = (request, factory, options) => {
      const filename = mocks.add({
        createDefaultMock: (file) => automock(loadActual(file), runnerJest.fn),
        factory,
        from,
        isVirtual: options?.virtual,
        request,
      });
      if (filename) {
        onMock?.(filename);
      } else if (projectSetupFiles.has(from)) {
        throw new Error(
          `Cannot mock "${request}" in ${from}: the module is not installed, or it is a part of Node.js.`,
        );
      }
      return jest;
    };
    const jest = {
      ...runnerJest,
      doMock: mock,
      mock,
      now: () => Date.now(),
      requireActual,
      requireMock: require,
    };
    return jest;
  }

  function runSetupFiles() {
    const require = createRequire(path.join(projectRoot, 'package.json'));
    const { performance } = globalThis;
    require(resolvePresetSetup(projectRequire, reactNativeRoot));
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
      const filename = require.resolve(setupFile);
      // A setup file of the project also gets the `jest` object, so it can mock packages
      projectSetupFiles.add(filename);
      loadModule(filename, transform);
    }
  }

  const runtime = {
    getRunnerMocks: mocks.getRunnerCalls,
    isManaged: (filename) => resolver.isManaged(filename) || mocks.has(filename),
    isMocked: (filename) => mocks.has(filename),
    load,
    loadCompiled,
    reactNativeRoot,
    resolve,
    resolvePendingMock: mocks.resolvePending,
    resolvePlatformFile: resolver.resolvePlatformFile,
    resolveVirtualMock: mocks.resolveVirtual,
  };
  return { runSetupFiles, runtime };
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

module.exports = { INSTALLATION_KEY, installRuntime, RUNTIME_EXPRESSION };
