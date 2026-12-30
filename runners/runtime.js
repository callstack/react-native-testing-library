'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const nodeModule = require('node:module');
const path = require('node:path');
const vm = require('node:vm');

const { hoistMocks } = require('./hoist-mocks.js');
const {
  findManifestRoot,
  findPackageRoot,
  getManagedFilesPattern,
  readManifest,
} = require('./managed-packages.js');
const {
  hasReactNativeCondition,
  resolvePackageExports,
  resolvePackageImports,
} = require('./package-exports.js');

const RUNTIME_KEY = Symbol.for('@testing-library/react-native/runtime');
const ASSET_PATTERN = /\.(bmp|gif|jpe?g|mp4|png|psd|svg|webp)$/;
// Nested `package.json` files, such as `dist/esm/package.json`, do not have the `exports` of the package.
// Yarn with `nodeLinker: pnpm` keeps packages in `.store/<id>/package`.
const PACKAGE_ROOT_PATTERN =
  /^.*[\\/]node_modules[\\/](?:\.store[\\/][^\\/]+[\\/]package|(?:@[^\\/]+[\\/])?[^\\/]+)(?=[\\/])/;
const CACHE_VERSION = 2;

/**
 * Loads React Native, and the packages built on it, as CommonJS modules in Node or Bun.
 *
 * It does the work that the Jest preset of React Native gets from Jest: strip Flow, resolve
 * `.ios.js` files, and replace native modules with the mocks from the same preset.
 */
function installRuntime({
  // Connects the runtime to the module system of the runner, before a setup file imports a package
  connectModules,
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
  if (globalThis[RUNTIME_KEY]) {
    return globalThis[RUNTIME_KEY];
  }

  const projectRequire = nodeModule.createRequire(path.join(projectRoot, 'package.json'));
  const reactNativeRoot = findReactNativeRoot(projectRoot);
  const transform = createTransform(projectRequire, projectRoot);
  const resolver = createResolver({ jestResolver, packages, platform, projectRoot });

  const moduleCache = new Map();
  const mockFactories = new Map();
  const mockCache = new Map();
  const pendingMocks = new Set();
  const virtualMocks = new Set();
  const mockCalls = [];
  const mockHelpers = new Set();
  const projectSetupFiles = new Set();

  function load(filename) {
    if (!mockFactories.has(filename)) {
      return loadActual(filename);
    }
    if (!mockCache.has(filename)) {
      mockCache.set(filename, createMock(filename));
    }
    return mockCache.get(filename);
  }

  function createMock(filename) {
    const isNested = pendingMocks.has(filename);
    pendingMocks.add(filename);
    try {
      return mockFactories.get(filename)();
    } finally {
      if (!isNested) {
        pendingMocks.delete(filename);
      }
    }
  }

  /** Files that the runner must not select itself: see the resolver, and mocked files of any package. */
  function resolve(request, from) {
    const filename = resolver.resolveFilename(request, from) ?? resolveVirtualMock(request, from);
    return filename && (resolver.isReactNativeFile(filename) || mockFactories.has(filename))
      ? filename
      : undefined;
  }

  /** Finds a mock from `jest.mock(name, factory, { virtual: true })` for a module that does not exist. */
  function resolveVirtualMock(request, from) {
    const filename = getVirtualFilename(request, from);
    return virtualMocks.has(filename) ? filename : undefined;
  }

  /** The file that a missing module would have, so a virtual mock is like the mock of a file. */
  function getVirtualFilename(request, from) {
    const directory = request.startsWith('.')
      ? path.dirname(from)
      : path.join(projectRoot, 'node_modules');
    return path.resolve(directory, request);
  }

  /** Finds a mocked file whose factory still runs, so the request is a circular import in the actual module. */
  function resolvePendingMock(request, from) {
    const filename = pendingMocks.size > 0 ? resolver.resolveFilename(request, from) : undefined;
    return pendingMocks.has(filename) ? filename : undefined;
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
      mockFactories.has(filename) ||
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
        const actualFilename = resolver.resolveFilename(request, from);
        const isVirtual = options?.virtual && !actualFilename && !nodeModule.isBuiltin(request);
        const filename = isVirtual ? getVirtualFilename(request, from) : actualFilename;
        if (isVirtual) {
          virtualMocks.add(filename);
        }
        if (filename) {
          mockFactories.set(
            filename,
            factory ?? (() => automock(loadActual(filename), runnerJest.fn)),
          );
          mockCache.delete(filename);
          mockCalls.push({ filename, from, request });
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

  const runtime = {
    assetPattern: ASSET_PATTERN,
    /** The calls that mock files which the runner loads. The runner can select another file for the request. */
    getRunnerMocks: () =>
      mockCalls.filter(
        ({ filename }) => virtualMocks.has(filename) || !resolver.isManaged(filename),
      ),
    isManaged: (filename) => resolver.isManaged(filename) || mockFactories.has(filename),
    isMocked: (filename) => mockFactories.has(filename),
    load,
    loadCompiled,
    reactNativeRoot,
    require: createRequire(path.join(projectRoot, 'package.json')),
    requireActual: createRequire(path.join(projectRoot, 'package.json'), loadActual),
    resolve,
    resolvePendingMock,
    resolvePlatformFile: resolver.resolvePlatformFile,
    resolveVirtualMock,
  };
  globalThis[RUNTIME_KEY] = runtime;
  connectModules(runtime);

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
  return runtime;
}

function findReactNativeRoot(projectRoot) {
  const projectRequire = nodeModule.createRequire(path.join(projectRoot, 'package.json'));
  return path.dirname(projectRequire.resolve('react-native/package.json'));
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

function createResolver({ jestResolver, packages, platform, projectRoot }) {
  const reactNativeRoot = findReactNativeRoot(projectRoot);
  const extensions = ['.js', '.jsx', '.ts', '.tsx', '.json'];
  const suffixes = [`.${platform}`, '.native', ''].flatMap((variant) =>
    extensions.map((extension) => variant + extension),
  );
  const customResolver =
    jestResolver && nodeModule.createRequire(path.join(projectRoot, 'package.json'))(jestResolver);
  const resolutions = new Map();
  let isResolving = false;
  const managedFilesPattern = getManagedFilesPattern(packages);
  const isManaged = (filename) => managedFilesPattern.test(filename);
  const manifests = new Map();
  const reactNativeVariants = new Set();

  /** Managed files, and files of other packages that only a resolver for React Native selects. */
  const isReactNativeFile = (filename) => isManaged(filename) || reactNativeVariants.has(filename);

  /**
   * Finds out if a file is in an installed package with a `react-native` condition. The answer depends
   * only on the file, so it is the same for a file that no request resolved in this process.
   */
  function isInConditionPackage(filename) {
    const [packageRoot] = PACKAGE_ROOT_PATTERN.exec(filename) ?? [];
    return (
      packageRoot !== undefined &&
      isFile(path.join(packageRoot, 'package.json')) &&
      hasReactNativeCondition(getManifest(packageRoot).exports)
    );
  }

  /** Returns the file to load, or `undefined` for a module that the runner resolves itself. */
  function resolve(request, from) {
    const filename = resolveFilename(request, from);
    return filename && isReactNativeFile(filename) ? filename : undefined;
  }

  function resolveFilename(request, from) {
    // From Node.js 24, `require.resolve()` calls the module hooks, which call this function again
    if (isResolving) {
      return undefined;
    }
    const directory = path.dirname(from);
    const key = `${directory}\0${request}`;
    if (!resolutions.has(key)) {
      isResolving = true;
      try {
        resolutions.set(key, resolveUncached(request, from, directory));
      } finally {
        isResolving = false;
      }
    }
    return resolutions.get(key);
  }

  function resolveUncached(request, from, directory) {
    if (nodeModule.isBuiltin(request)) {
      return undefined;
    }

    if (!customResolver) {
      return findFile(request, from, suffixes);
    }
    try {
      return customResolver(request, {
        basedir: directory,
        // As in Jest, it throws, so the resolver can try another request
        defaultResolver(name, options) {
          const filename = findFile(name, from, options?.extensions ?? suffixes);
          if (!filename) {
            throw Object.assign(new Error(`Cannot find module '${name}' from '${from}'`), {
              code: 'MODULE_NOT_FOUND',
            });
          }
          return filename;
        },
        extensions: suffixes,
        rootDir: projectRoot,
      });
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND') {
        throw error;
      }
      return undefined;
    }
  }

  function findFile(request, from, allowedSuffixes) {
    const directory = path.dirname(from);
    let filename;
    if (request.startsWith('.') || path.isAbsolute(request)) {
      filename = resolveFile(path.resolve(directory, request), allowedSuffixes);
    } else if (request === 'react-native') {
      filename = path.join(reactNativeRoot, 'index.js');
    } else if (request.startsWith('react-native/')) {
      const subpath = request.slice('react-native/'.length);
      filename =
        resolveFile(path.join(reactNativeRoot, subpath), allowedSuffixes) ??
        resolveFile(path.join(reactNativeRoot, 'src', subpath), allowedSuffixes);
    } else if (request.startsWith('#')) {
      filename = findPrivateFile(request, from, allowedSuffixes);
    } else {
      filename = findPackageFile(request, from, allowedSuffixes);
    }
    return filename;
  }

  /** Finds a file from the `imports` of the package that contains the `from` file. */
  function findPrivateFile(request, from, allowedSuffixes) {
    const packageRoot = findManifestRoot(path.dirname(from));
    const { imports } = getManifest(packageRoot);
    const target = resolvePackageImports(imports, request);
    if (!target) {
      return undefined;
    }

    const filename = target.startsWith('.')
      ? resolveFile(path.join(packageRoot, target), allowedSuffixes)
      : findFile(target, path.join(packageRoot, 'package.json'), allowedSuffixes);
    if (filename && hasReactNativeCondition(imports)) {
      reactNativeVariants.add(filename);
    }
    return filename;
  }

  function findPackageFile(request, from, allowedSuffixes) {
    const [, name, subpath] = /^((?:@[^/]+\/)?[^/]+)(.*)$/.exec(request) ?? [];
    const packageRoot = name && findPackageRoot(name, path.dirname(from));
    const exports = packageRoot && getManifest(packageRoot).exports;
    const filename =
      packageRoot && resolveInPackage(packageRoot, exports, subpath, allowedSuffixes);

    if (filename && isManaged(filename)) {
      return filename;
    }
    if (filename && (hasReactNativeCondition(exports) || hasPlatformSuffix(filename))) {
      reactNativeVariants.add(filename);
      return filename;
    }
    try {
      return nodeModule.createRequire(from).resolve(request);
    } catch {
      // The native `require` reports the error
      return filename;
    }
  }

  function resolveInPackage(packageRoot, exports, subpath, allowedSuffixes) {
    if (exports === undefined || exports === null) {
      // The separator prevents a match with a file next to the package, such as `node_modules/lib.js`
      return resolveFile(path.join(packageRoot, subpath || path.sep), allowedSuffixes);
    }
    const target = resolvePackageExports(exports, `.${subpath}`);
    return target ? resolveFile(path.join(packageRoot, target), allowedSuffixes) : undefined;
  }

  function hasPlatformSuffix(filename) {
    const { ext, name } = path.parse(filename);
    return suffixes.includes(path.extname(name) + ext) && path.extname(name) !== '';
  }

  function getManifest(directory) {
    if (!manifests.has(directory)) {
      manifests.set(directory, readManifest(directory));
    }
    return manifests.get(directory);
  }

  function resolveFile(basePath, allowedSuffixes) {
    if (isAsset(basePath) || isFile(basePath)) {
      return basePath;
    }
    const addSuffixes = (filePath) => allowedSuffixes.map((suffix) => filePath + suffix);
    const main = findMain(basePath);
    return [
      ...addSuffixes(basePath),
      ...(main ? [main, ...addSuffixes(main), ...addSuffixes(path.join(main, 'index'))] : []),
      ...addSuffixes(path.join(basePath, 'index')),
    ].find(isFile);
  }

  function findMain(directory) {
    if (!isFile(path.join(directory, 'package.json'))) {
      return undefined;
    }
    const { main } = getManifest(directory);
    return typeof main === 'string' ? path.join(directory, main) : undefined;
  }

  /** Finds a file such as `Button.ios.tsx` or `Button/index.ios.tsx` in the source code of the user. */
  function resolvePlatformFile(basePath) {
    const filename = resolveFile(basePath, suffixes);
    return filename && hasPlatformSuffix(filename) ? filename : undefined;
  }

  return {
    isInConditionPackage,
    isManaged,
    isReactNativeFile,
    resolve,
    resolveFilename,
    resolvePlatformFile,
  };
}

function createTransform(projectRequire, projectRoot) {
  const presetPath = projectRequire.resolve('@react-native/babel-preset');
  const versions = [
    CACHE_VERSION,
    projectRequire('@react-native/babel-preset/package.json').version,
    projectRequire('@babel/core/package.json').version,
    // The preset gives different code for each environment
    process.env.BABEL_ENV ?? process.env.NODE_ENV,
  ].join('-');
  const cacheRoot = path.join(
    findManifestRoot(projectRoot),
    'node_modules/.cache/@testing-library/react-native',
  );
  fs.mkdirSync(cacheRoot, { recursive: true });
  let babel;

  return function transform(filename) {
    const source = fs.readFileSync(filename, 'utf8');
    const key = crypto
      .createHash('sha1')
      .update(`${versions}\0${filename}\0${source}`)
      .digest('hex');
    const cachePath = path.join(cacheRoot, `${key}.js`);
    try {
      return fs.readFileSync(cachePath, 'utf8');
    } catch {
      // Not in the cache yet
    }

    babel ??= projectRequire('@babel/core');
    const { code } = babel.transformSync(source, {
      babelrc: false,
      compact: false,
      configFile: false,
      filename,
      plugins: [hoistMocks],
      presets: [presetPath],
    });
    // Worker threads have the same process id
    const temporaryPath = `${cachePath}.${crypto.randomUUID()}`;
    fs.writeFileSync(temporaryPath, code);
    fs.renameSync(temporaryPath, cachePath);
    return code;
  };
}

/** Same rules as the automock of Jest: mock functions and classes, empty arrays, other values as they are. */
function automock(value, fn, mocks = new Map()) {
  const isFunction = typeof value === 'function';
  if (!isFunction && (value === null || typeof value !== 'object')) {
    return value;
  }
  if (mocks.has(value)) {
    return mocks.get(value);
  }

  const mock = isFunction ? fn() : Array.isArray(value) ? [] : {};
  mocks.set(value, mock);
  if (Array.isArray(value)) {
    return mock;
  }
  for (const key of getMockableKeys(value)) {
    mock[key] = automock(value[key], fn, mocks);
  }
  if (isFunction && value.prototype) {
    for (const key of getMockableKeys(value.prototype)) {
      mock.prototype[key] = automock(value.prototype[key], fn, mocks);
    }
  }
  return mock;
}

const SKIPPED_KEYS = new Set(['arguments', 'caller', 'constructor', 'length', 'name', 'prototype']);

/**
 * Own and inherited keys, because class methods are not enumerable. As in Jest, a mock does not have the
 * getters, except in an ES module, where Babel exports the values with getters.
 */
function getMockableKeys(value) {
  const keys = new Set();
  for (
    let object = value;
    object && object !== Object.prototype && object !== Function.prototype;
    object = Object.getPrototypeOf(object)
  ) {
    for (const key of Object.getOwnPropertyNames(object)) {
      const isGetter = Object.getOwnPropertyDescriptor(object, key).get !== undefined;
      if (!SKIPPED_KEYS.has(key) && (!isGetter || object.__esModule)) {
        keys.add(key);
      }
    }
  }
  return keys;
}

function isProjectFile(filename) {
  return !/[\\/]node_modules[\\/]/.test(filename);
}

function callsJestMock(filename) {
  return isFile(filename) && /\bjest\.mock\(/.test(fs.readFileSync(filename, 'utf8'));
}

function isAsset(filename) {
  return ASSET_PATTERN.test(filename);
}

function isFile(filename) {
  return fs.statSync(filename, { throwIfNoEntry: false })?.isFile() ?? false;
}

module.exports = { createResolver, installRuntime, RUNTIME_KEY };
