/* globals jest */
import { act } from './act';
import { addToCleanupQueue, removeFromCleanupQueue } from './cleanup';
import { getConfig } from './config';
import { flushMicroTasks } from './flush-micro-tasks';
import { copyStackTraceIfNeeded, ErrorWithStack } from './helpers/errors';
import {
  clearTimeout,
  getJestFakeTimersType,
  jestFakeTimersAreEnabled,
  setTimeout,
} from './helpers/timers';
import { wrapAsync } from './helpers/wrap-async';

const DEFAULT_INTERVAL = 50;

export type WaitForOptions = {
  timeout?: number;
  interval?: number;
  stackTraceError?: ErrorWithStack;
  onTimeout?: (error: Error) => Error;
};

/**
 * Waits until `expectation` stops throwing, or until the timeout passes.
 *
 * Works with both real and Jest fake timers. With fake timers, it moves the fake time forward.
 *
 * @param expectation Function to call repeatedly. When it returns a promise, `waitFor` waits for it.
 * @param options Timeout and interval, in ms, and a callback to customize the timeout error.
 * @returns The value returned by `expectation`, or the value its promise resolves to.
 */
export function waitFor<T>(expectation: () => T, options?: WaitForOptions): Promise<T> {
  const callSiteError = new ErrorWithStack('STACK_TRACE_ERROR', waitFor);
  const optionsWithStackTrace = { stackTraceError: callSiteError, ...options };

  return wrapAsync(() => waitForInternal(expectation, optionsWithStackTrace));
}

function waitForInternal<T>(
  expectation: () => T,
  {
    timeout = getConfig().asyncUtilTimeout,
    interval = DEFAULT_INTERVAL,
    stackTraceError,
    onTimeout,
  }: WaitForOptions,
): Promise<T> {
  if (typeof expectation !== 'function') {
    throw new TypeError('Received `expectation` arg must be a function');
  }

  // eslint-disable-next-line no-async-promise-executor
  return new Promise(async (resolve, reject) => {
    let lastExpectationError: unknown;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let finished = false;
    let promiseStatus = 'idle';

    let overallTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
    const cleanupQueueCallback = () => finalizeWaitFor({ rejectOnAbort: true });

    const fakeTimersType = getJestFakeTimersType();

    if (fakeTimersType) {
      checkExpectation();
      let fakeTimeRemaining = timeout;
      while (!finished) {
        if (!jestFakeTimersAreEnabled()) {
          const error = new Error(
            `Changed from using fake timers to real timers while using waitFor. This is not allowed and will result in very strange behavior. Please ensure you're awaiting all async things your test is doing before changing to real timers. For more info, please go to https://github.com/testing-library/dom-testing-library/issues/830`,
          );
          copyStackTraceIfNeeded(error, stackTraceError);
          reject(error);
          return;
        }

        if (fakeTimeRemaining <= 0) {
          handleTimeout();
          return;
        }

        fakeTimeRemaining -= interval;

        await advanceFakeTimersByInterval(fakeTimersType, interval);
        checkExpectation();
        await flushMicroTasks();
      }
    } else {
      overallTimeoutTimer = setTimeout(handleTimeout, timeout);
      intervalId = setInterval(checkRealTimersCallback, interval);
      addToCleanupQueue(cleanupQueueCallback);
      checkExpectation();
    }

    function finalizeWaitFor({ rejectOnAbort = false } = {}) {
      /* istanbul ignore next */
      if (finished) {
        return;
      }

      finished = true;

      removeFromCleanupQueue(cleanupQueueCallback);

      if (rejectOnAbort) {
        reject(new Error('waitFor was aborted by cleanup'));
      }

      if (overallTimeoutTimer) {
        clearTimeout(overallTimeoutTimer);
        overallTimeoutTimer = null;
      }

      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function onDone(done: { type: 'result'; result: T } | { type: 'error'; error: unknown }) {
      if (finished) {
        return;
      }

      finalizeWaitFor();

      if (done.type === 'error') {
        reject(done.error);
      } else {
        resolve(done.result);
      }
    }

    function checkRealTimersCallback() {
      if (jestFakeTimersAreEnabled()) {
        const error = new Error(
          `Changed from using real timers to fake timers while using waitFor. This is not allowed and will result in very strange behavior. Please ensure you're awaiting all async things your test is doing before changing to fake timers. For more info, please go to https://github.com/testing-library/dom-testing-library/issues/830`,
        );
        copyStackTraceIfNeeded(error, stackTraceError);
        return onDone({ type: 'error', error });
      } else {
        return checkExpectation();
      }
    }

    function checkExpectation() {
      /* istanbul ignore next */
      if (promiseStatus === 'pending') {
        return;
      }

      try {
        const result = expectation();

        // @ts-expect-error result can be a promise
        if (typeof result?.then === 'function') {
          const promiseResult: Promise<T> = result as unknown as Promise<T>;
          promiseStatus = 'pending';
          // eslint-disable-next-line promise/catch-or-return, promise/prefer-await-to-then
          promiseResult.then(
            (resolvedValue) => {
              promiseStatus = 'resolved';
              onDone({ type: 'result', result: resolvedValue });
              return;
            },
            (rejectedValue) => {
              promiseStatus = 'rejected';
              lastExpectationError = rejectedValue;
              return;
            },
          );
        } else {
          onDone({ type: 'result', result: result });
        }
      } catch (error) {
        lastExpectationError = error;
      }
    }

    function handleTimeout() {
      let error: Error;
      if (lastExpectationError) {
        if (lastExpectationError instanceof Error) {
          error = lastExpectationError;
        } else {
          error = new Error(String(lastExpectationError));
        }

        copyStackTraceIfNeeded(error, stackTraceError);
      } else {
        error = new Error('Timed out in waitFor.');
        copyStackTraceIfNeeded(error, stackTraceError);
      }

      let errorForRejection: unknown = error;
      if (typeof onTimeout === 'function') {
        try {
          const result = onTimeout(error);
          if (result) {
            errorForRejection = result;
          }
        } catch (onTimeoutError) {
          errorForRejection = onTimeoutError;
        }
      }
      onDone({ type: 'error', error: errorForRejection });
    }
  });
}

function advanceFakeTimersByInterval(fakeTimersType: 'modern' | 'legacy', interval: number) {
  return act(() =>
    fakeTimersType === 'modern'
      ? jest.advanceTimersByTimeAsync(interval)
      : jest.advanceTimersByTime(interval),
  );
}
