import { createRequire } from 'node:module';

import { INSTALLATION_KEY } from '../../../runners/runtime.js';

const globals = globalThis as Record<symbol, unknown>;
const require = createRequire(import.meta.url);

function loadNewRuntimeModule(): typeof import('../../../runners/runtime.js') {
  const filename = require.resolve('../../../runners/runtime.js');
  delete require.cache[filename];
  return require(filename);
}

test('a failed setup throws the same error for each later test file, also if the module loads again', () => {
  const installation = globals[INSTALLATION_KEY];
  delete globals[INSTALLATION_KEY];

  let connectCount = 0;
  const options = {
    connectModules: () => {
      connectCount += 1;
      throw new Error('Setup failed');
    },
    projectRoot: import.meta.dirname,
  };
  try {
    const { installRuntime } = loadNewRuntimeModule();
    expect(() => installRuntime(options)).toThrow('Setup failed');
    expect(() => installRuntime(options)).toThrow('Setup failed');
    expect(() => loadNewRuntimeModule().installRuntime(options)).toThrow('Setup failed');
    expect(connectCount).toBe(1);
  } finally {
    globals[INSTALLATION_KEY] = installation;
  }
});
