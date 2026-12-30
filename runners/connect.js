'use strict';

/**
 * Connects the library to a test runner. Call it from a setup file, which runs before the tests.
 *
 * The runner can keep modules between test files, so the library can load only once for many files.
 * For this reason, the setup file registers the hooks, and the library only supplies them.
 */
function connectTestRunner({ afterAll, afterEach, beforeAll, ...testRunner }) {
  const previous = globalThis.__RNTL_TEST_RUNNER__;
  let hooks = previous?.getLifecycleHooks();

  globalThis.__RNTL_SCREEN_LISTENERS__ ??= new Set();
  globalThis.__RNTL_TEST_RUNNER__ = {
    ...testRunner,
    // A test can fake only `Date`, so check `setTimeout` as the library does in Jest
    isFakeTimers: () => testRunner.isFakeTimers() && globalThis.setTimeout.clock !== undefined,
    onScreenChange: () => {
      for (const listener of globalThis.__RNTL_SCREEN_LISTENERS__) {
        listener();
      }
    },
    realTimers: previous?.realTimers ?? { clearTimeout, setImmediate, setTimeout },
    getLifecycleHooks: () => hooks,
    setLifecycleHooks: (newHooks) => {
      hooks = newHooks;
    },
  };

  beforeAll(() => hooks?.beforeAll());
  afterEach(() => hooks?.afterEach());
  afterAll(() => hooks?.afterAll());
}

module.exports = { connectTestRunner };
