'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { hoistMocks } = require('./hoist-mocks.js');
const { findManifestRoot } = require('./managed-packages.js');

const CACHE_VERSION = 2;

/** Compiles files with the Babel preset of React Native, and keeps the results in a disk cache. */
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

module.exports = { createTransform };
