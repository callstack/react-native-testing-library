import * as React from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Pressable, Text, View } from 'react-native';

import { userEvent } from '../..';
import { configure, render, screen } from '../../..';
import { _console } from '../../../helpers/logger';
import { isModernEventSystem } from '../../../test-utils/event-system';
import {
  createEventLogger,
  getEventsNames,
  getTouchEventPayloads,
} from '../../../test-utils/events';

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(0);
});

test.each(['press', 'longPress'] as const)(
  '%s() calls the touch handlers of a Pressable and its ancestors (legacy: calls none)',
  async (action) => {
    const { events, logEvent } = createEventLogger();
    await render(
      <View onTouchStart={logEvent('parent start')} onTouchEnd={logEvent('parent end')}>
        <Pressable
          onPress={logEvent('press')}
          onTouchStart={logEvent('start')}
          onTouchEnd={logEvent('end')}
        >
          <Text>Press me</Text>
        </Pressable>
      </View>,
    );

    await userEvent.setup()[action](screen.getByText('Press me'));

    expect(getEventsNames(events)).toEqual(
      isModernEventSystem() ? ['start', 'parent start', 'press', 'end', 'parent end'] : ['press'],
    );
  },
);

describe('modern event system', () => {
  beforeEach(() => {
    configure({ eventSystem: 'modern' });
  });

  test('press() calls the press callbacks before the touch handlers', async () => {
    const { events, logEvent } = createEventLogger();
    // External fact: the types of React Native 0.86 and older do not have these props.
    const captureProps = {
      onTouchStartCapture: logEvent('startCapture'),
      onTouchEndCapture: logEvent('endCapture'),
    };
    await render(
      <View {...captureProps}>
        <Pressable
          testID="pressable"
          onPressIn={logEvent('pressIn')}
          onPressOut={logEvent('pressOut')}
          onPress={logEvent('press')}
          onTouchStart={logEvent('start')}
          onTouchEnd={logEvent('end')}
        />
      </View>,
    );

    await userEvent.setup().press(screen.getByTestId('pressable'));

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'startCapture',
      'start',
      'pressOut',
      'press',
      'endCapture',
      'end',
    ]);
  });

  test('longPress() calls onLongPress between the touch handlers', async () => {
    const { events, logEvent } = createEventLogger();
    await render(
      <Pressable
        testID="pressable"
        onLongPress={logEvent('longPress')}
        onTouchStart={logEvent('start')}
        onTouchEnd={logEvent('end')}
      />,
    );

    await userEvent.setup().longPress(screen.getByTestId('pressable'));

    expect(getEventsNames(events)).toEqual(['start', 'longPress', 'end']);
  });

  test('press() calls the responder handlers before the touch handlers', async () => {
    const { events, logEvent } = createEventLogger();
    await render(
      <View
        testID="responder"
        onStartShouldSetResponder={() => true}
        onResponderGrant={logEvent('grant')}
        onResponderStart={logEvent('responderStart')}
        onResponderEnd={logEvent('responderEnd')}
        onResponderRelease={logEvent('release')}
        onTouchStart={logEvent('start')}
        onTouchEnd={logEvent('end')}
      />,
    );

    await userEvent.setup().press(screen.getByTestId('responder'));

    expect(getEventsNames(events)).toEqual([
      'grant',
      'responderStart',
      'start',
      'responderEnd',
      'release',
      'end',
    ]);
  });

  test('press() passes the native touch of the press callbacks to the touch handlers', async () => {
    const { events, logEvent } = createEventLogger();
    const targets: unknown[] = [];
    await render(
      <Pressable
        onPressIn={logEvent('pressIn')}
        onTouchStart={(event) => {
          logEvent('start')(event);
          targets.push(event.target);
        }}
        onTouchEnd={logEvent('end')}
      >
        <Text>Press me</Text>
      </Pressable>,
    );

    await userEvent.setup().press(screen.getByText('Press me'));

    const [pressIn, start, end] = getTouchEventPayloads(events);
    expect(start).toMatchObject({ type: 'touchstart' });
    expect(start.nativeEvent).toEqual(pressIn.nativeEvent);
    expect(start.nativeEvent.touches).toHaveLength(1);
    expect(end).toMatchObject({ type: 'touchend' });
    expect(end.nativeEvent).toMatchObject({ touches: [], changedTouches: [{ identifier: 0 }] });
    expect(targets).toEqual([screen.getByText('Press me')]);
  });

  test('press() calls the touch handlers of a disabled Pressable', async () => {
    const { events, logEvent } = createEventLogger();
    await render(
      <Pressable
        testID="pressable"
        disabled
        onPress={logEvent('press')}
        onTouchStart={logEvent('start')}
        onTouchEnd={logEvent('end')}
      />,
    );

    await userEvent.setup().press(screen.getByTestId('pressable'));

    expect(getEventsNames(events)).toEqual(['start', 'end']);
  });

  test('press() calls the touch handlers of a View that does not handle presses', async () => {
    jest.spyOn(_console, 'warn').mockImplementation(() => {});
    configure({ eventDiagnostics: true });
    const { events, logEvent } = createEventLogger();
    await render(
      <View testID="view" onTouchStart={logEvent('start')} onTouchEnd={logEvent('end')} />,
    );

    await userEvent.setup().press(screen.getByTestId('view'));

    expect(getEventsNames(events)).toEqual(['start', 'end']);
    expect(_console.warn).not.toHaveBeenCalled();
  });

  test.each([
    [undefined, 500],
    [200, 200],
  ])(
    'longPress() with duration %s holds the touch of a View without a responder for %s ms',
    async (duration, expectedTime) => {
      const onTouchEnd = jest.fn(() => Date.now());
      await render(<View testID="view" onTouchEnd={onTouchEnd} />);

      await userEvent.setup().longPress(screen.getByTestId('view'), { duration });

      expect(onTouchEnd).toHaveReturnedWith(expectedTime);
    },
  );

  test('press() starts the touch at the ancestor of a View with pointerEvents="none"', async () => {
    const onTouchStart = jest.fn();
    const onParentTouchStart = jest.fn();
    await render(
      <View onTouchStart={onParentTouchStart}>
        <View testID="view" pointerEvents="none" onTouchStart={onTouchStart} />
      </View>,
    );

    await userEvent.setup().press(screen.getByTestId('view'));

    expect(onTouchStart).not.toHaveBeenCalled();
    expect(onParentTouchStart).toHaveBeenCalledTimes(1);
  });

  test('stopPropagation() in onTouchStart keeps the event from the parent, but not the press', async () => {
    const onParentTouchStart = jest.fn();
    const onPress = jest.fn();
    await render(
      <View onTouchStart={onParentTouchStart}>
        <Pressable
          testID="pressable"
          onPress={onPress}
          onTouchStart={(event: GestureResponderEvent) => event.stopPropagation()}
        />
      </View>,
    );

    await userEvent.setup().press(screen.getByTestId('pressable'));

    expect(onParentTouchStart).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('press() renders state updates from onPress after onTouchEnd, as one touch end', async () => {
    const seenCounts: number[] = [];
    function Counter() {
      const [count, setCount] = React.useState(0);
      return (
        <Pressable
          onPress={() => setCount((value) => value + 1)}
          onTouchEnd={() => seenCounts.push(count)}
        >
          <Text>Count: {count}</Text>
        </Pressable>
      );
    }
    await render(<Counter />);

    await userEvent.setup().press(screen.getByText('Count: 0'));

    expect(seenCounts).toEqual([0]);
    expect(screen.getByText('Count: 1')).toBeOnTheScreen();
  });

  test('press() does not call onTouchEnd of an element that the touch start unmounts', async () => {
    const onTouchEnd = jest.fn();
    function Dismissible() {
      const [isShown, setIsShown] = React.useState(true);
      return isShown ? (
        <View testID="view" onTouchStart={() => setIsShown(false)} onTouchEnd={onTouchEnd} />
      ) : null;
    }
    await render(<Dismissible />);

    await userEvent.setup().press(screen.getByTestId('view'));

    expect(screen.queryByTestId('view')).not.toBeOnTheScreen();
    expect(onTouchEnd).not.toHaveBeenCalled();
  });

  test('press() calls onTouchEnd and then throws when onPress throws', async () => {
    const onTouchEnd = jest.fn();
    await render(
      <Pressable
        testID="pressable"
        onPress={() => {
          throw new Error('press failed');
        }}
        onTouchEnd={onTouchEnd}
      />,
    );

    await expect(userEvent.setup().press(screen.getByTestId('pressable'))).rejects.toThrow(
      'press failed',
    );
    expect(onTouchEnd).toHaveBeenCalledTimes(1);
  });
});
