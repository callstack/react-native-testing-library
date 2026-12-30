import { installRuntime, RUNTIME_KEY } from '../../../runners/runtime.js';

const globals = globalThis as Record<symbol, unknown>;

test('a failed setup throws the same error for each later test file', () => {
  const installedRuntime = globals[RUNTIME_KEY];
  delete globals[RUNTIME_KEY];

  let connectCount = 0;
  const install = () =>
    installRuntime({
      connectModules: () => {
        connectCount += 1;
        throw new Error('Setup failed');
      },
      projectRoot: import.meta.dirname,
    });
  try {
    expect(install).toThrow('Setup failed');
    expect(install).toThrow('Setup failed');
    expect(connectCount).toBe(1);
  } finally {
    globals[RUNTIME_KEY] = installedRuntime;
  }
});
