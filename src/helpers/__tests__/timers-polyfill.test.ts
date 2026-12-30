test('setImmediate polyfill keeps using real timers when fake timers are enabled', async () => {
  // Ref: https://github.com/callstack/react-native-testing-library/issues/1767
  jest.useRealTimers();

  const originalSetImmediate = globalThis.setImmediate;
  // @ts-expect-error simulates a missing native `setImmediate`, to use the polyfill
  delete globalThis.setImmediate;

  let setImmediate!: (fn: () => void) => unknown;
  try {
    jest.isolateModules(() => {
      // oxlint-disable-next-line typescript/no-require-imports -- the module must load after the test changes the environment
      setImmediate = require('../timers').setImmediate;
    });
  } finally {
    globalThis.setImmediate = originalSetImmediate;
  }

  jest.useFakeTimers({ legacyFakeTimers: false });
  try {
    const resolved = await new Promise<boolean>((resolve) => setImmediate(() => resolve(true)));
    expect(resolved).toBe(true);
  } finally {
    jest.useRealTimers();
  }
}, 10_000);

export {};
