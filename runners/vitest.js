'use strict';

const nodeModule = require('node:module');
const path = require('node:path');

const { findReactNativePackages } = require('./managed-packages.js');
const { createResolver } = require('./runtime.js');

const SETUP_FILE = path.join(__dirname, 'vitest-setup.mjs');
const ASSET_PATTERN = /\.(bmp|gif|jpe?g|mp4|png|psd|svg|webp)$/;
const ASSET_PREFIX = '\0react-native-asset:';
const EXTENSIONS = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'];
// The Vitest defaults without `requestAnimationFrame`. The preset of React Native implements it with
// `setTimeout`, so animations end at the same time as in Jest.
const FAKE_TIMERS = [
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'setImmediate',
  'clearImmediate',
  'performance',
  'Date',
];

function reactNativeTesting({
  jestResolver,
  jestSetupFiles = [],
  packages: extraPackages = [],
  platform = 'ios',
} = {}) {
  if (!nodeModule.registerHooks) {
    throw new Error(
      `React Native Testing Library needs Node.js 22.15.0 or later to run in Vitest, but this is ${process.version}.`,
    );
  }

  let projectRequire;
  let projectRoot;
  let resolver;

  return {
    name: '@testing-library/react-native',
    enforce: 'pre',
    // Vitest handles asset files before it calls plugins, so the plugin changes their ids
    async resolveId(source, importer) {
      if (!ASSET_PATTERN.test(source)) {
        if (!importer || source.startsWith('\0')) {
          return undefined;
        }
        if (source.startsWith('.')) {
          // A virtual mock can replace a missing file, so all imports of this file need the same id
          return (
            (await this.resolve(source, importer, { skipSelf: true })) ??
            path.resolve(path.dirname(importer), source)
          );
        }
        // `require` inside the packages must get the same file, or there are two copies of a package
        return resolver.resolve(source, importer);
      }
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      return resolved && `${ASSET_PREFIX}${resolved.id}.js`;
    },
    load(id) {
      if (!id.startsWith(ASSET_PREFIX)) {
        return undefined;
      }
      const filename = JSON.stringify(id.slice(ASSET_PREFIX.length, -'.js'.length));
      return `export default globalThis[Symbol.for('@testing-library/react-native/runtime')].load(${filename});`;
    },
    // Vite parses JSX only in `.jsx` and `.tsx` files, but React Native projects also use `.js`
    transform(code, id) {
      const isProjectFile = path.isAbsolute(id) && !id.includes('/node_modules/');
      return isProjectFile && id.endsWith('.js') && code.includes('<')
        ? transformJsx(projectRequire, code, id)
        : undefined;
    },
    config(config) {
      projectRoot = path.resolve(config.root ?? config.test?.root ?? '.');
      projectRequire = nodeModule.createRequire(path.join(projectRoot, 'package.json'));
      checkVitestVersion(projectRequire);
      const packages = [...findReactNativePackages(projectRoot), ...extraPackages];
      resolver = createResolver({ jestResolver, packages, platform, projectRoot });

      // Vite adds the returned arrays at the end, but this setup file must run before the user's files
      config.test ??= {};
      config.test.setupFiles = [SETUP_FILE, config.test.setupFiles ?? []].flat();

      return {
        resolve: {
          conditions: ['react-native'],
          extensions: [`.${platform}`, '.native', ''].flatMap((variant) =>
            EXTENSIONS.map((extension) => variant + extension),
          ),
        },
        test: {
          environment: 'node',
          // Projects with a shared Vite server ignore the test options from this hook
          sharedViteServer: false,
          fakeTimers: config.test.fakeTimers?.toFake ? {} : { toFake: FAKE_TIMERS },
          env: {
            RNTL_RUNTIME_OPTIONS: JSON.stringify({
              jestResolver,
              jestSetupFiles,
              packages,
              platform,
              projectRoot,
            }),
          },
          server: {
            deps: {
              external: [new ExternalFilesPattern(resolver)],
            },
          },
        },
      };
    },
    configResolved(config) {
      if (config.test?.pool?.startsWith('vm')) {
        throw new Error(
          `React Native Testing Library does not support the \`${config.test.pool}\` pool of Vitest. Use \`forks\` or \`threads\`.`,
        );
      }
      // Vitest caches the resolved imports of a file, so a change in the Jest resolver must clear them
      if (jestResolver) {
        config.configFileDependencies.push(projectRequire.resolve(jestResolver));
      }
    },
  };
}

/**
 * The peer dependency accepts all versions of Vitest, because npm stops the installation in a project
 * that uses the library with Jest and has an older Vitest for other tests.
 */
function checkVitestVersion(projectRequire) {
  let version;
  try {
    ({ version } = projectRequire('vitest/package.json'));
  } catch {
    // In a monorepo, Vitest can be in another package than the tests
    return;
  }
  if (Number.parseInt(version, 10) < 4) {
    throw new Error(
      `React Native Testing Library needs Vitest 4 or later, but this is ${version}.`,
    );
  }
}

/** Compiles only JSX, with the same Babel plugin and options as the preset of React Native. */
async function transformJsx(projectRequire, source, filename) {
  const presetRequire = nodeModule.createRequire(
    projectRequire.resolve('@react-native/babel-preset'),
  );
  const { code, map } = await projectRequire('@babel/core').transformAsync(source, {
    babelrc: false,
    configFile: false,
    filename,
    plugins: [
      [presetRequire.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }],
    ],
    sourceMaps: true,
    // A project file can also be CommonJS, where the plugin must add `require`, not `import`
    sourceType: 'unambiguous',
  });
  return { code, map };
}

/**
 * Vitest does not load the matching files itself, so Node.js has the only copy of them. The result must
 * depend only on the file: Vitest does not resolve the imports of a file from its cache again, so in a
 * repeat run the resolver does not get these requests.
 */
class ExternalFilesPattern extends RegExp {
  constructor(resolver) {
    super('react-native-files');
    this.resolver = resolver;
  }

  test(id) {
    const filename = path.normalize(id);
    return (
      this.resolver.isManaged(filename) ||
      (/\.[cm]?js$/.test(filename) && this.resolver.isInConditionPackage(filename))
    );
  }
}

module.exports = { reactNativeTesting };
