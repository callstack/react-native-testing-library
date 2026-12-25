import { jestFakeTimersAreEnabled } from '../timers';
describe('timers', () => {
  it('should not mock timers if RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS is set', () => {
    process.env.RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS = 'true';
    jest.useFakeTimers();
    expect(jestFakeTimersAreEnabled()).toEqual(false);
  });

  it('setImmediate polyfill keeps using real timers when fake timers are enabled', async () => {
    // Regression test for https://github.com/callstack/react-native-testing-library/issues/1767.
    // The module captures its timer functions once at import time. When the environment
    // has no native `setImmediate` (e.g. jsdom/browser) it falls back to a polyfill built
    // on `setTimeout`; that `setTimeout` must be the real one, so the polyfill keeps
    // working after fake timers are re-applied (as happens during auto-cleanup).
    delete process.env.RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS;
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
});
