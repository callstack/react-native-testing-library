/* globals jest */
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
  // istanbul ignore if
  if (
    typeof jest === 'undefined' ||
    typeof globalObj.setTimeout === 'undefined' ||
    process.env.RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS
  ) {
    return null;
  }

  if (
    // @ts-expect-error jest mutates setTimeout
    typeof globalObj.setTimeout._isMockFunction !== 'undefined' &&
    // @ts-expect-error jest mutates setTimeout
    globalObj.setTimeout._isMockFunction
  ) {
    return 'legacy';
  }

  if (
    // @ts-expect-error jest mutates setTimeout
    typeof globalObj.setTimeout.clock !== 'undefined' &&
    typeof jest.getRealSystemTime !== 'undefined' &&
    areModernFakeTimersActive()
  ) {
    return 'modern';
  }

  return null;
}

function areModernFakeTimersActive(): boolean {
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

type BindTimeFunctions = {
  clearTimeoutFn: typeof clearTimeout;
  setImmediateFn: typeof setImmediate;
  setTimeoutFn: typeof setTimeout;
};

function bindTimeFunctions(): BindTimeFunctions {
  const realSetTimeout = globalObj.setTimeout;

  function setImmediatePolyfillOnRealTimers(fn: () => void) {
    return realSetTimeout(fn, 0);
  }

  return {
    clearTimeoutFn: globalObj.clearTimeout,
    setImmediateFn: globalObj.setImmediate || setImmediatePolyfillOnRealTimers,
    setTimeoutFn: realSetTimeout,
  };
}

const { clearTimeoutFn, setImmediateFn, setTimeoutFn } = runWithRealTimers(
  bindTimeFunctions,
) as BindTimeFunctions;

export {
  clearTimeoutFn as clearTimeout,
  getJestFakeTimersType,
  jestFakeTimersAreEnabled,
  runWithRealTimers,
  setImmediateFn as setImmediate,
  setTimeoutFn as setTimeout,
};
