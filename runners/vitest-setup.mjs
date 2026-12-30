import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, test, vi } from 'vitest';

import connect from './connect.js';
import runtimeModule from './runtime.js';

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

if (!globalThis[RUNTIME_KEY]) {
  const runtime = installRuntime({
    globals: { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, test },
    jest: vi,
    ...JSON.parse(process.env.RNTL_RUNTIME_OPTIONS),
  });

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
      if (!filename || !runtime.isManaged(filename)) {
        return nextLoad(url, context);
      }
      return {
        format: 'commonjs',
        shortCircuit: true,
        source: `module.exports = globalThis[Symbol.for(${JSON.stringify(RUNTIME_KEY.description)})].load(${JSON.stringify(filename)});`,
      };
    },
  });
}
