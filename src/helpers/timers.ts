/* globals jest */
// Ref: https://github.com/testing-library/dom-testing-library/blob/6049cc0bc7cf2201625c476c95fa6299d0e2fa8b/src/helpers.js
// Source of most of this file.
import { getTestRunner } from './test-runner';

const globalObj = typeof window === 'undefined' ? global : window;

type FakeTimersTypes = 'modern' | 'legacy';

function runWithRealTimers<T>(callback: () => T): T {
  const fakeTimersType = getJestFakeTimersType();
  if (fakeTimersType) {
    jest.useRealTimers();
  }

  const callbackReturnValue = callback();

  if (fakeTimersType) {
    const fakeTimersConfig = getFakeTimersConfigFromType(fakeTimersType);
    jest.useFakeTimers(fakeTimersConfig);
  }

  return callbackReturnValue;
}

function getJestFakeTimersType(): FakeTimersTypes | null {
  const testRunner = getTestRunner();
  if (testRunner) {
    const isFake = !process.env.RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS && testRunner.isFakeTimers();
    return isFake ? 'modern' : null;
  }

  // istanbul ignore if -- tests always run in Jest with auto-detection enabled
  if (
    typeof jest === 'undefined' ||
    globalObj.setTimeout === undefined ||
    process.env.RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS
  ) {
    return null;
  }

  if (
    // @ts-expect-error jest mutates setTimeout
    globalObj.setTimeout._isMockFunction !== undefined &&
    // @ts-expect-error jest mutates setTimeout
    globalObj.setTimeout._isMockFunction
  ) {
    return 'legacy';
  }

  if (
    // @ts-expect-error jest mutates setTimeout
    globalObj.setTimeout.clock !== undefined &&
    jest.getRealSystemTime !== undefined &&
    areModernFakeTimersActive()
  ) {
    return 'modern';
  }

  return null;
}

function areModernFakeTimersActive(): boolean {
  // External fact: `jest.getRealSystemTime()` throws if modern fake timers are off.
  try {
    jest.getRealSystemTime();
    return true;
  } catch {
    return false;
  }
}

function getFakeTimersConfigFromType(type: FakeTimersTypes) {
  return type === 'legacy' ? { legacyFakeTimers: true } : { legacyFakeTimers: false };
}

const jestFakeTimersAreEnabled = (): boolean => Boolean(getJestFakeTimersType());

function advanceTimersByTime(ms: number): void {
  (getTestRunner() ?? jest).advanceTimersByTime(ms);
}

function advanceTimersByTimeAsync(ms: number): Promise<void> {
  return (getTestRunner() ?? jest).advanceTimersByTimeAsync(ms);
}

type BindTimeFunctions = {
  clearTimeoutFn: typeof clearTimeout;
  setImmediateFn: typeof setImmediate;
  setTimeoutFn: typeof setTimeout;
};

function bindTimeFunctions(): BindTimeFunctions {
  // Ref: https://github.com/callstack/react-native-testing-library/issues/1767
  // Capture the real `setTimeout` now. If the polyfill reads `globalObj.setTimeout` later, it gets the
  // fake one after fake timers are applied again. Node has `setImmediate`, but environments such as
  // jsdom do not.
  const realSetTimeout = globalObj.setTimeout;

  function setImmediatePolyfill(fn: () => void) {
    return realSetTimeout(fn, 0);
  }

  return {
    clearTimeoutFn: globalObj.clearTimeout,
    setImmediateFn: globalObj.setImmediate || setImmediatePolyfill,
    setTimeoutFn: realSetTimeout,
  };
}

function getRealTimeFunctions(): BindTimeFunctions {
  const realTimers = getTestRunner()?.realTimers;
  if (!realTimers) {
    return runWithRealTimers(bindTimeFunctions);
  }

  return {
    clearTimeoutFn: realTimers.clearTimeout,
    setImmediateFn: realTimers.setImmediate,
    setTimeoutFn: realTimers.setTimeout,
  };
}

const { clearTimeoutFn, setImmediateFn, setTimeoutFn } = getRealTimeFunctions();

export {
  advanceTimersByTime,
  advanceTimersByTimeAsync,
  clearTimeoutFn as clearTimeout,
  getJestFakeTimersType,
  jestFakeTimersAreEnabled,
  runWithRealTimers,
  setImmediateFn as setImmediate,
  setTimeoutFn as setTimeout,
};
