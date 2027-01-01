export type TestRunner = {
  advanceTimersByTime: (ms: number) => void;
  advanceTimersByTimeAsync: (ms: number) => Promise<void>;
  expect: { extend: (matchers: Record<string, unknown>) => void };
  isFakeTimers: () => boolean;
  onScreenChange?: () => void;
  realTimers: {
    clearTimeout: typeof clearTimeout;
    setImmediate: typeof setImmediate;
    setTimeout: typeof setTimeout;
  };
  setLifecycleHooks: (hooks: LifecycleHooks) => void;
};

export type LifecycleHooks = {
  beforeAll: () => void;
  afterEach: () => Promise<void>;
  afterAll: () => void;
};

declare global {
  var __RNTL_TEST_RUNNER__: TestRunner | undefined;
}

export function getTestRunner(): TestRunner | undefined {
  return globalThis.__RNTL_TEST_RUNNER__;
}
