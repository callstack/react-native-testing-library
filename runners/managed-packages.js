'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SEPARATOR = '[\\\\/]';
// Yarn with `nodeLinker: pnpm` keeps `@scope/name` in `.store/@scope-name-<source>-<hash>/package`. The
// source is `npm-<version>`, `virtual` for a package with peer dependencies, or another protocol.
const STORE_SUFFIX = `-(?:npm-[^\\\\/]+|[^-\\\\/]+)-[\\da-f]+${SEPARATOR}package`;

/**
 * Matches the files that the runtime loads: React Native, its `@react-native/*` packages, and
 * `packages`. Node loads the build tools, because they compile the other packages.
 */
function getManagedFilesPattern(packages = []) {
  const names = [
    '(?:jest-)?react-native',
    `@react-native(?:-community)?${SEPARATOR}(?!babel-|codegen${SEPARATOR}|metro-)[^\\\\/]+`,
    ...packages.map((name) => escapeName(name).replaceAll('/', SEPARATOR)),
  ];
  const storeNames = [
    '(?:jest-)?react-native',
    '@react-native-(?!(?:community-)?(?:babel-|codegen-|metro-))[^\\\\/]+',
    ...packages.map((name) => escapeName(name).replaceAll('/', '-')),
  ];
  const directory = `${SEPARATOR}node_modules${SEPARATOR}`;
  const packageRoot = `(?:${names.join('|')}|\\.store${SEPARATOR}(?:${storeNames.join('|')})${STORE_SUFFIX})`;
  return new RegExp(
    `${directory}${packageRoot}${SEPARATOR}(?!(?:.*${SEPARATOR})?node_modules${SEPARATOR})`,
  );
}

function escapeName(name) {
  return name.replaceAll('.', '\\.');
}

/**
 * Finds the installed packages that have a peer dependency on `react-native`. They have code for
 * Metro, such as JSX, Flow or ES modules in `.js` files, so Node cannot load them.
 */
function findReactNativePackages(projectRoot) {
  const found = new Set();
  const visited = new Set();

  function visit(directory, dependencies) {
    for (const name of Object.keys(dependencies)) {
      const packageRoot = findPackageRoot(name, directory);
      if (!packageRoot || visited.has(packageRoot)) {
        continue;
      }
      visited.add(packageRoot);
      const manifest = readManifest(packageRoot);
      if (manifest.peerDependencies?.['react-native'] && name !== '@testing-library/react-native') {
        found.add(name);
        visit(packageRoot, { ...manifest.dependencies, ...manifest.peerDependencies });
      }
    }
  }

  const manifest = readManifest(findManifestRoot(projectRoot));
  visit(projectRoot, { ...manifest.dependencies, ...manifest.devDependencies });
  return [...found];
}

/** Finds the closest folder with a `package.json`: the root of the tests can be a folder such as `src`. */
function findManifestRoot(projectRoot) {
  for (let directory = projectRoot; ; directory = path.dirname(directory)) {
    if (fs.existsSync(path.join(directory, 'package.json'))) {
      return directory;
    }
    if (directory === path.dirname(directory)) {
      throw new Error(
        `Cannot find a package.json file in ${projectRoot} or in its parent folders.`,
      );
    }
  }
}

function findPackageRoot(name, from) {
  for (let directory = from; ; directory = path.dirname(directory)) {
    const candidate = path.join(directory, 'node_modules', name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return fs.realpathSync(candidate);
    }
    if (directory === path.dirname(directory)) {
      return undefined;
    }
  }
}

function readManifest(directory) {
  return JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
}

module.exports = {
  findManifestRoot,
  findPackageRoot,
  findReactNativePackages,
  getManagedFilesPattern,
  readManifest,
};
