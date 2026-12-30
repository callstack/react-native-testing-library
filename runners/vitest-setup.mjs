import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, test, vi } from 'vitest';

import connect from './connect.js';
import resolverModule from './resolver.js';
import runtimeModule from './runtime.js';

const { ASSET_PATTERN } = resolverModule;
const { installRuntime, RUNTIME_KEY } = runtimeModule;

connect.connectTestRunner({
  advanceTimersByTime: (ms) => void vi.advanceTimersByTime(ms),
  advanceTimersByTimeAsync: async (ms) => void (await vi.advanceTimersByTimeAsync(ms)),
  afterAll,
  afterEach,
  beforeAll,
  expect,
  isFakeTimers: () => vi.isFakeTimers(),
});

const runtime = installRuntime({
  connectModules: registerModuleHooks,
  globals: { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, test },
  jest: vi,
  // Node.js cannot load all source files of the project: it does not find `./api.ts` for `./api`
  shouldLoadProjectFile: () => true,
  ...JSON.parse(process.env.RNTL_RUNTIME_OPTIONS),
});

// Vite can select another file than Jest for the same request, such as the ES module of a package, and
// Node.js does not load the files of the project. So Vitest must find the files of these mocks itself.
for (const { filename, from, request } of runtime.getRunnerMocks()) {
  // `vi.doMock()` resolves the request from the file that calls it
  const callDoMock = vm.runInThisContext(
    '(function callDoMock(vi, request, factory) { vi.doMock(request, factory); })',
    { filename: from },
  );
  callDoMock(vi, request, () => createMockNamespace(runtime.load(filename)));
}

function registerModuleHooks(runtime) {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const filename =
        context.parentURL?.startsWith('file:') && !specifier.startsWith('file:')
          ? runtime.resolve(specifier, fileURLToPath(context.parentURL))
          : undefined;
      if (!filename) {
        return nextResolve(specifier, context);
      }
      const url = pathToFileURL(filename).href;
      return runtime.isManaged(filename)
        ? { format: 'commonjs', shortCircuit: true, url }
        : { shortCircuit: true, url };
    },
    load(url, context, nextLoad) {
      const filename = url.startsWith('file:') ? fileURLToPath(url) : undefined;
      // Vite handles only an `import` of an asset
      if (!filename || !(runtime.isManaged(filename) || ASSET_PATTERN.test(filename))) {
        return nextLoad(url, context);
      }
      const exports = `globalThis[Symbol.for(${JSON.stringify(RUNTIME_KEY.description)})].load(${JSON.stringify(filename)})`;
      return runtime.isMocked(filename) && context.conditions.includes('import')
        ? {
            format: 'module',
            shortCircuit: true,
            source: createMockModule(exports, runtime.load(filename)),
          }
        : { format: 'commonjs', shortCircuit: true, source: `module.exports = ${exports};` };
    },
  });
}

/** Same exports as Babel gives in Jest: an export that the mock does not have is `undefined`. */
function createMockNamespace(exports) {
  // Vitest rejects a function and an array
  const isRejected = typeof exports === 'function' || Array.isArray(exports);
  const target = isRejected ? { ...exports } : Object(exports);
  return new Proxy(target, {
    get: (_, name) => (name === 'default' && !exports?.__esModule ? exports : target[name]),
    has: () => true,
  });
}

/** ES modules in packages need the names of the exports, which Node.js cannot find in CommonJS code. */
function createMockModule(expression, exports) {
  const names = Object.keys(exports ?? {}).filter((name) => name !== 'default');
  return [
    `const m = ${expression};`,
    'export default m?.__esModule ? m.default : m;',
    ...names.map((name, index) => {
      const key = JSON.stringify(name);
      return `const e${index} = m[${key}]; export { e${index} as ${key} };`;
    }),
  ].join('\n');
}
