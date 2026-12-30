'use strict';

const fs = require('node:fs');
const nodeModule = require('node:module');
const path = require('node:path');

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

// The images of the React Native preset, and the other media files and fonts that Metro bundles
const ASSET_PATTERN =
  /\.(aac|aiff|bmp|caf|gif|jpe?g|m4a|m4v|mov|mp3|mp4|mpe?g|otf|png|psd|svg|ttf|wav|webm|webp|xml)$/;
// Nested `package.json` files, such as `dist/esm/package.json`, do not have the `exports` of the package.
// Yarn with `nodeLinker: pnpm` keeps packages in `.store/<id>/package`.
const PACKAGE_ROOT_PATTERN =
  /^.*[\\/]node_modules[\\/](?:\.store[\\/][^\\/]+[\\/]package|(?:@[^\\/]+[\\/])?[^\\/]+)(?=[\\/])/;

/** Finds files and packages in the same way as Jest with the preset of React Native. */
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

function findReactNativeRoot(projectRoot) {
  const projectRequire = nodeModule.createRequire(path.join(projectRoot, 'package.json'));
  return path.dirname(projectRequire.resolve('react-native/package.json'));
}

function isAsset(filename) {
  return ASSET_PATTERN.test(filename);
}

function isFile(filename) {
  return fs.statSync(filename, { throwIfNoEntry: false })?.isFile() ?? false;
}

module.exports = { ASSET_PATTERN, createResolver, findReactNativeRoot, isAsset, isFile };
