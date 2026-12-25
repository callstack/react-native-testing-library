import * as React from 'react';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';

import { configure, fireEvent, render, screen, waitFor } from '..';
import { cleanup } from '../pure';
import type { TimerType } from '../test-utils/timers';
import { setupTimeType } from '../test-utils/timers';

beforeEach(() => {
  jest.useRealTimers();
});

describe('successful waiting', () => {
  test('waits for expect() assertion to pass', async () => {
    const mockFunction = jest.fn();

    function AsyncComponent() {
      React.useEffect(() => {
        setTimeout(() => mockFunction(), 100);
      }, []);

      return <View />;
    }

    await render(<AsyncComponent />);
    await waitFor(() => expect(mockFunction).toHaveBeenCalled());
    expect(mockFunction).toHaveBeenCalledTimes(1);
  });

  test.each(['real', 'fake', 'fake-legacy'] as const)(
    'waits for query with %s timers',
    async (timerType) => {
      setupTimeType(timerType as TimerType);
      function AsyncComponent() {
        const [text, setText] = React.useState('Loading...');

        React.useEffect(() => {
          setTimeout(() => setText('Loaded'), 100);
        }, []);

        return <Text>{text}</Text>;
      }

      setupTimeType(timerType);
      await render(<AsyncComponent />);
      await waitFor(() => screen.getByText('Loaded'));
      expect(screen.getByText('Loaded')).toBeOnTheScreen();
    },
  );

  test('waits for async event with fireEvent', async () => {
    const Component = ({ onDelayedPress }: { onDelayedPress: () => void }) => {
      return (
        <Pressable
          onPress={() =>
            setTimeout(() => {
              onDelayedPress();
            }, 100)
          }
        >
          <Text>Press</Text>
        </Pressable>
      );
    };

    const onDelayedPress = jest.fn();
    await render(<Component onDelayedPress={onDelayedPress} />);

    await fireEvent.press(screen.getByText('Press'));
    await waitFor(() => {
      expect(onDelayedPress).toHaveBeenCalled();
    });
  });

  test.each(['real', 'fake', 'fake-legacy'] as const)(
    'flushes scheduled updates before returning with %s timers',
    async (timerType) => {
      setupTimeType(timerType);

      function Component({ onPress }: { onPress: (color: string) => void }) {
        const [color, setColor] = React.useState('green');
        const [syncedColor, setSyncedColor] = React.useState(color);

        // Cascading state updates
        React.useEffect(() => {
          setSyncedColor(color);
        }, [color]);

        React.useEffect(() => {
          // oxlint-disable-next-line typescript/no-floating-promises, promise/catch-or-return, promise/prefer-await-to-then
          Promise.resolve('red').then((c) => setColor(c));
        }, []);

        return (
          <View testID="root">
            <Text>{color}</Text>
            <Pressable onPress={() => onPress(syncedColor)}>
              <Text>Trigger</Text>
            </Pressable>
          </View>
        );
      }

      const onPress = jest.fn();
      await render(<Component onPress={onPress} />);
      await waitFor(() => screen.getByText('red'));

      // Check that the `onPress` callback is called with the already-updated value of `syncedColor`.
      await fireEvent.press(screen.getByText('Trigger'));
      expect(onPress).toHaveBeenCalledWith('red');
    },
  );

  test('continues waiting when expectation returns a promise that rejects', async () => {
    let attemptCount = 0;
    const maxAttempts = 3;

    await waitFor(
      () => {
        attemptCount++;
        if (attemptCount < maxAttempts) {
          return Promise.reject(new Error('Not ready yet'));
        }
        return Promise.resolve('Success');
      },
      { timeout: 1000 },
    );

    expect(attemptCount).toBe(maxAttempts);
  });
});

describe('timeout errors', () => {
  test.each(['real', 'fake', 'fake-legacy'] as const)(
    'throws timeout error when condition never succeeds with %s timers',
    async (timerType) => {
      setupTimeType(timerType);
      function Component() {
        return <Text>Hello</Text>;
      }

      await render(<Component />);
      await expect(
        waitFor(() => screen.getByText('Never appears'), { timeout: 100 }),
      ).rejects.toThrow('Unable to find an element with text: Never appears');
    },
  );

  test('throws generic timeout error when promise rejects with falsy value until timeout', async () => {
    await expect(
      // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- the test needs a falsy rejection value
      waitFor(() => Promise.reject(null), {
        timeout: 100,
      }),
    ).rejects.toThrow('Timed out in waitFor.');
  });

  test('uses custom error from onTimeout callback when timeout occurs', async () => {
    const customErrorMessage = 'Custom timeout error: Element never appeared';

    await render(<View />);
    await expect(
      waitFor(() => screen.getByText('Never appears'), {
        timeout: 100,
        onTimeout: () => new Error(customErrorMessage),
      }),
    ).rejects.toThrow(customErrorMessage);
  });

  test('onTimeout callback returning falsy value keeps original error', async () => {
    await render(<View />);
    // When onTimeout returns null/undefined/false, the original error should be kept (line 181 false branch)
    await expect(
      waitFor(() => screen.getByText('Never appears'), {
        timeout: 100,
        // @ts-expect-error: checks a value that the types do not permit
        onTimeout: () => null,
      }),
    ).rejects.toThrow('Unable to find an element with text: Never appears');
  });

  test('rejects with onTimeout error when onTimeout callback throws', async () => {
    await expect(
      waitFor(
        () => {
          throw new Error('Original timeout error');
        },
        {
          timeout: 10,
          onTimeout: () => {
            throw new Error('onTimeout failed');
          },
        },
      ),
    ).rejects.toThrow('onTimeout failed');
  });

  test('rejects with onTimeout value when onTimeout throws a non-Error value', async () => {
    await expect(
      waitFor(
        () => {
          throw new Error('Original timeout error');
        },
        {
          timeout: 10,
          onTimeout: () => {
            // oxlint-disable-next-line typescript/only-throw-error -- the test needs a thrown value that is not an Error
            throw 'onTimeout failed with string';
          },
        },
      ),
    ).rejects.toBe('onTimeout failed with string');
  });
});

describe('error handling', () => {
  test('throws TypeError when expectation is not a function', async () => {
    // @ts-expect-error: checks a value that the types do not permit
    await expect(waitFor(null)).rejects.toThrow('Received `expectation` arg must be a function');
  });

  test('converts non-Error thrown value to Error when timeout occurs', async () => {
    const errorMessage = 'Custom string error';

    let caughtError: unknown;
    try {
      await waitFor(
        () => {
          // oxlint-disable-next-line typescript/only-throw-error -- the test needs a thrown value that is not an Error
          throw errorMessage;
        },
        { timeout: 50 },
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(Error);
    expect((caughtError as Error).message).toBe(errorMessage);
  });

  test('throws error when switching from real timers to fake timers during waitFor', async () => {
    await render(<View />);

    const waitForPromise = waitFor(() => {
      // This will never pass, but we'll switch timers before timeout
      return screen.getByText('Never appears');
    });

    // Switch to fake timers while waitFor is running
    jest.useFakeTimers();

    await expect(waitForPromise).rejects.toThrow(
      'Changed from using real timers to fake timers while using waitFor',
    );
  });

  test('throws error when switching from fake timers to real timers during waitFor', async () => {
    jest.useFakeTimers();
    await render(<View />);

    const waitForPromise = waitFor(() => {
      // This will never pass, but we'll switch timers before timeout
      return screen.getByText('Never appears');
    });

    // Switch to real timers while waitFor is running
    jest.useRealTimers();

    await expect(waitForPromise).rejects.toThrow(
      'Changed from using fake timers to real timers while using waitFor',
    );
  });

  test('cleanup rejects pending waitFor calls and stops real timer polling', async () => {
    const expectation = jest.fn(() => {
      throw new Error('Not ready yet');
    });

    const waitForPromise = waitFor(expectation, { timeout: 300, interval: 20 });

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(expectation).toHaveBeenCalled();

    await cleanup();
    await expect(waitForPromise).rejects.toThrow('waitFor was aborted by cleanup');

    const callsAfterCleanup = expectation.mock.calls.length;

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(expectation).toHaveBeenCalledTimes(callsAfterCleanup);
  });

  test('async expectation resolving after cleanup abort has no effect', async () => {
    let resolveExpectation!: (value: string) => void;
    const expectationPromise = new Promise<string>((resolve) => {
      resolveExpectation = resolve;
    });

    const waitForPromise = waitFor(() => expectationPromise, { timeout: 300, interval: 20 });

    // Wait for at least one interval tick so the expectation is called and its promise is pending
    await new Promise((resolve) => setTimeout(resolve, 30));

    // Start cleanup while the expectation promise is still pending
    const cleanupPromise = cleanup();

    // Resolve the expectation promise while cleanup is in progress
    resolveExpectation('success');

    await cleanupPromise;
    await expect(waitForPromise).rejects.toThrow('waitFor was aborted by cleanup');
  });
});

describe('configuration', () => {
  test('waits for element with custom interval', async () => {
    const mockFn = jest.fn(() => {
      throw Error('test');
    });

    try {
      await waitFor(() => mockFn(), { timeout: 400, interval: 200 });
    } catch {
      // suppress
    }

    expect(mockFn).toHaveBeenCalledTimes(2);
  });

  test('waitFor defaults to asyncUtilTimeout config option', async () => {
    function Component() {
      const [active, setActive] = React.useState(false);

      const handlePress = () => {
        setTimeout(() => setActive(true), 300);
      };

      return (
        <View>
          {active && <Text>Active</Text>}
          <Pressable onPress={handlePress}>
            <Text>Activate</Text>
          </Pressable>
        </View>
      );
    }

    configure({ asyncUtilTimeout: 100 });
    await render(<Component />);
    await fireEvent.press(screen.getByText('Activate'));
    expect(screen.queryByText('Active')).toBeNull();
    await expect(waitFor(() => screen.getByText('Active'))).rejects.toThrow();

    // Async action ends after 300ms and we only waited 100ms, so we need to wait
    // for the remaining async actions to finish
    await waitFor(() => screen.getByText('Active'), { timeout: 1000 });
  });

  test('waitFor timeout option takes precedence over asyncUtilTimeout config option', async () => {
    function AsyncTextToggle() {
      const [active, setActive] = React.useState(false);

      const handlePress = () => {
        setTimeout(() => setActive(true), 300);
      };

      return (
        <View>
          {active && <Text>Active</Text>}
          <TouchableOpacity onPress={handlePress}>
            <Text>Activate</Text>
          </TouchableOpacity>
        </View>
      );
    }

    configure({ asyncUtilTimeout: 2000 });
    await render(<AsyncTextToggle />);
    await fireEvent.press(screen.getByText('Activate'));
    expect(screen.queryByText('Active')).toBeNull();
    await expect(waitFor(() => screen.getByText('Active'), { timeout: 100 })).rejects.toThrow();

    // Async action ends after 300ms and we only waited 100ms, so we need to wait
    // for the remaining async actions to finish
    await waitFor(() => screen.getByText('Active'));
  });
});

describe('fake timers behavior', () => {
  test.each(['fake', 'fake-legacy'] as const)(
    'should not depend on real time when using %s timers',
    async (timerType) => {
      setupTimeType(timerType);
      const WAIT_FOR_INTERVAL = 20;
      const WAIT_FOR_TIMEOUT = WAIT_FOR_INTERVAL * 5;

      const blockThread = (timeToBlockThread: number, timerType: TimerType): void => {
        jest.useRealTimers();
        const end = Date.now() + timeToBlockThread;

        while (Date.now() < end) {
          // do nothing
        }

        setupTimeType(timerType);
      };

      const mockErrorFn = jest.fn(() => {
        // Wait 2 times interval so that check time is longer than interval
        blockThread(WAIT_FOR_INTERVAL * 2, timerType);
        throw new Error('test');
      });

      await expect(
        async () =>
          await waitFor(mockErrorFn, {
            timeout: WAIT_FOR_TIMEOUT,
            interval: WAIT_FOR_INTERVAL,
          }),
      ).rejects.toThrow();

      // Verify that the `waitFor` callback has been called the expected number of times
      // (timeout / interval + 1), so it confirms that the real duration of callback did not
      // cause the real clock timeout when running using fake timers.
      expect(mockErrorFn).toHaveBeenCalledTimes(WAIT_FOR_TIMEOUT / WAIT_FOR_INTERVAL + 1);
    },
  );

  test.each(['fake', 'fake-legacy'] as const)(
    'waits for assertion until timeout is met with %s timers and interval',
    async (timerType) => {
      setupTimeType(timerType);

      const expection = jest.fn(() => {
        throw Error('test');
      });

      try {
        await waitFor(() => expection(), { timeout: 400, interval: 200 });
      } catch {
        // suppress
      }

      expect(expection).toHaveBeenCalledTimes(3);
    },
  );

  test.each(['fake', 'fake-legacy'] as const)(
    'waits for assertion until timeout is met with %s timers, interval, and onTimeout',
    async (timerType) => {
      setupTimeType(timerType);

      const expection = jest.fn(() => {
        throw Error('test');
      });

      const onTimeout = jest.fn((e) => e);

      try {
        await waitFor(() => expection(), {
          timeout: 400,
          interval: 200,
          onTimeout,
        });
      } catch {
        // suppress
      }

      expect(expection).toHaveBeenCalledTimes(3);
      expect(onTimeout).toHaveBeenCalledTimes(1);
    },
  );

  test.each(['fake', 'fake-legacy'] as const)(
    'reaches the timer of the user when other code sets recursive %s timers rapidly',
    async (timerType) => {
      setupTimeType(timerType);

      let isRecursing = true;
      const startRecursiveTimer = () => {
        setTimeout(() => {
          if (isRecursing) startRecursiveTimer();
        }, 1);
      };
      startRecursiveTimer();

      let isReady = false;
      setTimeout(() => {
        isReady = true;
      }, 500);

      await waitFor(() => expect(isReady).toBe(true));
      isRecursing = false;
      expect(isReady).toBe(true);
    },
  );

  test.each(['fake', 'fake-legacy'] as const)(
    'accepts an async expectation that passes on the last interval with %s timers',
    async (timerType) => {
      setupTimeType(timerType);

      let isReady = false;
      setTimeout(() => {
        isReady = true;
      }, 100);
      const expectReady = async () => {
        await Promise.resolve();
        expect(isReady).toBe(true);
      };

      await waitFor(expectReady, { timeout: 100, interval: 100 });
      expect(isReady).toBe(true);
    },
  );

  test.each(['fake', 'fake-legacy'] as const)(
    'does not advance time after an async expectation passes with %s timers',
    async (timerType) => {
      setupTimeType(timerType);

      let isReady = false;
      const laterCallback = jest.fn();
      setTimeout(() => {
        isReady = true;
      }, 100);
      setTimeout(laterCallback, 200);
      const expectReady = async () => {
        await Promise.resolve();
        expect(isReady).toBe(true);
      };

      await waitFor(expectReady, { interval: 100 });
      expect(laterCallback).not.toHaveBeenCalled();
    },
  );
});
