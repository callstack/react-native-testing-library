import * as React from 'react';
import type { GestureResponderEvent } from 'react-native';
import { PanResponder, Pressable, Text, View } from 'react-native';

import { userEvent } from '../..';
import { configure, fireEvent, render, screen } from '../../..';
import { ResponderEvent } from '../../../events/modern/responder-event';
import { isModernEventSystem } from '../../../test-utils/event-system';

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(0);
});

type ResponderViewProps = {
  onGrant?: (event: GestureResponderEvent) => void;
  onRelease?: (event: GestureResponderEvent) => void;
};

function ResponderView({ onGrant, onRelease }: ResponderViewProps) {
  return (
    <View
      testID="responder"
      onStartShouldSetResponder={() => true}
      onResponderGrant={onGrant}
      onResponderRelease={onRelease}
    >
      <Text>Drag me</Text>
    </View>
  );
}

test('press() calls the responder handlers without holding the touch (legacy: holds it for 130 ms)', async () => {
  const calls: [string, number][] = [];
  await render(
    <ResponderView
      onGrant={() => calls.push(['grant', Date.now()])}
      onRelease={() => calls.push(['release', Date.now()])}
    />,
  );

  await userEvent.setup().press(screen.getByText('Drag me'));

  expect(calls).toEqual([
    ['grant', 0],
    ['release', isModernEventSystem() ? 0 : 130],
  ]);
});

test('press() does not call onPress of an ancestor', async () => {
  const onPress = jest.fn();
  const onRelease = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <ResponderView onRelease={onRelease} />
    </Pressable>,
  );

  await userEvent.setup().press(screen.getByText('Drag me'));

  expect(onRelease).toHaveBeenCalledTimes(1);
  expect(onPress).not.toHaveBeenCalled();
});

test('longPress() holds the touch for 500 ms by default', async () => {
  const calls: [string, number][] = [];
  await render(
    <ResponderView
      onGrant={() => calls.push(['grant', Date.now()])}
      onRelease={() => calls.push(['release', Date.now()])}
    />,
  );

  await userEvent.setup().longPress(screen.getByTestId('responder'));

  expect(calls).toEqual([
    ['grant', 0],
    ['release', 500],
  ]);
});

test('longPress() holds the touch for the given duration', async () => {
  const onRelease = jest.fn(() => Date.now());
  await render(<ResponderView onRelease={onRelease} />);

  await userEvent.setup().longPress(screen.getByTestId('responder'), { duration: 200 });

  expect(onRelease).toHaveReturnedWith(200);
});

test('does not call onResponderRelease of a responder that onResponderGrant unmounts', async () => {
  const onRelease = jest.fn();
  function Draggable() {
    const [isShown, setIsShown] = React.useState(true);
    return isShown ? (
      <ResponderView onGrant={() => setIsShown(false)} onRelease={onRelease} />
    ) : null;
  }
  await render(<Draggable />);

  await userEvent.setup().press(screen.getByText('Drag me'));

  expect(screen.queryByText('Drag me')).not.toBeOnTheScreen();
  expect(onRelease).toHaveBeenCalledTimes(0);
});

test.each(['press', 'longPress'] as const)(
  '%s() asks a PanResponder that reads the event',
  async (action) => {
    configure({ eventSystem: 'modern' });
    const onRelease = jest.fn();
    const panResponder = PanResponder.create({
      onStartShouldSetPanResponder: (event) => event.nativeEvent.touches.length === 1,
      onPanResponderRelease: onRelease,
    });
    await render(<View testID="pan" {...panResponder.panHandlers} />);

    await userEvent.setup()[action](screen.getByTestId('pan'));

    expect(onRelease).toHaveBeenCalledTimes(1);
  },
);

test('fireEvent.press() passes nativeEvent to the responder negotiation', async () => {
  configure({ eventSystem: 'modern' });
  const onPress = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <View
        testID="left-half"
        onStartShouldSetResponder={(event) => event.nativeEvent.pageX < 100}
      />
    </Pressable>,
  );

  await fireEvent.press(screen.getByTestId('left-half'), { nativeEvent: { pageX: 200 } });

  expect(onPress).toHaveBeenCalledTimes(1);
});

test('press() calls onPress once when both the element and its responder handlers have it', async () => {
  const onPress = jest.fn();
  const pressProps = { onPress };
  await render(
    <View
      testID="responder"
      onStartShouldSetResponder={() => true}
      onResponderRelease={onPress}
      {...pressProps}
    />,
  );
  configure({ eventSystem: 'modern' });

  await userEvent.setup().press(screen.getByTestId('responder'));

  expect(onPress).toHaveBeenCalledTimes(1);
});

test('press() calls onPress of a responder without responder handlers', async () => {
  const onPress = jest.fn();
  const pressProps = { onPress };
  await render(<View testID="responder" onStartShouldSetResponder={() => true} {...pressProps} />);

  await userEvent.setup().press(screen.getByTestId('responder'));

  expect(onPress).toHaveBeenCalledTimes(1);
});

describe('modern event system', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    configure({ eventSystem: 'modern' });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  test('passes a responder event from the pressed element to the responder', async () => {
    const targets: unknown[] = [];
    const onGrant = jest.fn((event: GestureResponderEvent) => {
      targets.push(event.target, event.currentTarget);
    });
    await render(<ResponderView onGrant={onGrant} />);

    await userEvent.setup().press(screen.getByText('Drag me'));

    const event: unknown = onGrant.mock.calls[0][0];
    expect(event).toBeInstanceOf(ResponderEvent);
    expect(event).toMatchObject({ type: 'responderGrant' });
    expect(targets).toEqual([screen.getByText('Drag me'), screen.getByTestId('responder')]);
  });

  test('press() works on PanResponder', async () => {
    const onGrant = jest.fn();
    const onRelease = jest.fn();
    const { panHandlers } = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (_event, { x0, y0 }) => onGrant({ x0, y0 }),
      onPanResponderRelease: onRelease,
    });
    await render(<View testID="pan" {...panHandlers} />);

    await userEvent.setup().press(screen.getByTestId('pan'));

    expect(onGrant).toHaveBeenCalledWith({ x0: 0, y0: 0 });
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  test.each(['press', 'longPress'] as const)(
    '%s() does not reach a Pressable when a View captures the touch',
    async (action) => {
      const onPress = jest.fn();
      const onRelease = jest.fn();
      await render(
        <View onStartShouldSetResponderCapture={() => true} onResponderRelease={onRelease}>
          <Pressable onPress={onPress} onLongPress={onPress}>
            <Text>Press me</Text>
          </Pressable>
        </View>,
      );

      await userEvent.setup()[action](screen.getByText('Press me'));

      expect(onPress).not.toHaveBeenCalled();
      expect(onRelease).toHaveBeenCalledTimes(1);
    },
  );

  test('press() and fireEvent.press() do not reach a Pressable when a PanResponder captures the touch', async () => {
    const onPress = jest.fn();
    const onRelease = jest.fn();
    const { panHandlers } = PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderRelease: onRelease,
    });
    await render(
      <View {...panHandlers}>
        <Pressable onPress={onPress}>
          <Text>Press me</Text>
        </Pressable>
      </View>,
    );

    await userEvent.setup().press(screen.getByText('Press me'));
    await fireEvent.press(screen.getByText('Press me'));

    expect(onPress).not.toHaveBeenCalled();
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  test('press() reaches a Pressable when the capture handlers decline the touch', async () => {
    const onPress = jest.fn();
    const { panHandlers } = PanResponder.create({
      onStartShouldSetPanResponderCapture: () => false,
    });
    await render(
      <View {...panHandlers}>
        <Pressable onPress={onPress}>
          <Text>Press me</Text>
        </Pressable>
      </View>,
    );

    await userEvent.setup().press(screen.getByText('Press me'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('press() calls onResponderStart and onResponderEnd in the order of a device', async () => {
    const calls: string[] = [];
    const log = (name: string) => () => {
      calls.push(name);
    };
    await render(
      <View
        testID="responder"
        onStartShouldSetResponder={() => true}
        onResponderGrant={log('grant')}
        onResponderStart={log('start')}
        onResponderEnd={log('end')}
        onResponderRelease={log('release')}
      />,
    );

    await userEvent.setup().press(screen.getByTestId('responder'));

    // External fact: React Native calls `grant` and `start` for the touch start, and `end` and
    // `release` for the touch end.
    expect(calls).toEqual(['grant', 'start', 'end', 'release']);
  });

  test.each(['press', 'longPress'] as const)(
    '%s() keeps the number of active touches of a PanResponder correct',
    async (action) => {
      const touches: [string, number][] = [];
      const { panHandlers } = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderStart: (_event, state) => touches.push(['start', state.numberActiveTouches]),
        onPanResponderEnd: (_event, state) => touches.push(['end', state.numberActiveTouches]),
        onPanResponderRelease: (_event, state) =>
          touches.push(['release', state.numberActiveTouches]),
      });
      await render(<View testID="pan" {...panHandlers} />);

      await userEvent.setup()[action](screen.getByTestId('pan'));

      expect(touches).toEqual([
        ['start', 1],
        ['end', 0],
        ['release', 0],
      ]);
    },
  );

  test('press() calls onResponderRelease and then throws when onResponderEnd throws', async () => {
    const onRelease = jest.fn();
    await render(
      <View
        testID="responder"
        onStartShouldSetResponder={() => true}
        onResponderEnd={() => {
          throw new Error('end failed');
        }}
        onResponderRelease={onRelease}
      />,
    );

    await expect(userEvent.setup().press(screen.getByTestId('responder'))).rejects.toThrow(
      'end failed',
    );
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['fireEvent.press()', 'onStartShouldSetResponder'],
    ['fireEvent.press()', 'onStartShouldSetResponderCapture'],
    ['userEvent.press()', 'onStartShouldSetResponder'],
    ['userEvent.press()', 'onStartShouldSetResponderCapture'],
  ])(
    '%s applies the state that %s updates when it declines the touch',
    async (api, handlerName) => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
      function Counter() {
        const [count, setCount] = React.useState(0);
        const handler = () => {
          setCount((value) => value + 1);
          return false;
        };
        return (
          <View testID="counter" {...{ [handlerName]: handler }}>
            <Text>Asked: {count}</Text>
          </View>
        );
      }
      await render(<Counter />);
      const press = api === 'fireEvent.press()' ? fireEvent.press : userEvent.setup().press;

      await press(screen.getByTestId('counter'));

      expect(screen.getByText('Asked: 1')).toBeOnTheScreen();
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    },
  );

  test('press() throws the error of onStartShouldSetResponder', async () => {
    await render(
      <View
        testID="responder"
        onStartShouldSetResponder={() => {
          throw new Error('negotiation failed');
        }}
      />,
    );

    await expect(userEvent.setup().press(screen.getByTestId('responder'))).rejects.toThrow(
      'negotiation failed',
    );
  });

  test('stopPropagation() in the responder negotiation does not keep the touch from a child', async () => {
    const onPress = jest.fn();
    await render(
      <View
        onStartShouldSetResponderCapture={(event) => {
          event.stopPropagation();
          return false;
        }}
      >
        <Pressable onPress={onPress}>
          <Text>Press me</Text>
        </Pressable>
      </View>,
    );

    await userEvent.setup().press(screen.getByText('Press me'));
    await fireEvent.press(screen.getByText('Press me'));

    // External fact: since React Native 0.88, only a returned `true` ends the negotiation. See
    // `negotiateResponder()` in `ReactNativeResponder.js`.
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  // External fact: `negotiateResponder()` in `ReactNativeResponder.js` checks for `=== true`.
  test('a truthy value from onStartShouldSetResponder does not take the press from an ancestor', async () => {
    const onPress = jest.fn();
    const onRelease = jest.fn();
    // @ts-expect-error -- JavaScript code can return a value that is not a boolean
    const onStartShouldSetResponder = (): boolean => 1;
    await render(
      <Pressable onPress={onPress}>
        <View
          testID="child"
          onStartShouldSetResponder={onStartShouldSetResponder}
          onResponderRelease={onRelease}
        />
      </Pressable>,
    );

    await userEvent.setup().press(screen.getByTestId('child'));
    await fireEvent.press(screen.getByTestId('child'));

    expect(onPress).toHaveBeenCalledTimes(2);
    expect(onRelease).not.toHaveBeenCalled();
  });

  // External fact: `Text.js` in React Native adds the press handlers only for `onPress`,
  // `onLongPress` or `onStartShouldSetResponder`, and only if the `Text` is not disabled.
  test.each([
    { name: 'only onPressIn', props: { onPressIn: jest.fn() } },
    { name: 'only onPressOut', props: { onPressOut: jest.fn() } },
    {
      name: 'disabled and onStartShouldSetResponder',
      props: { disabled: true, onStartShouldSetResponder: () => true },
    },
  ])('a Text with $name does not take the press from an ancestor', async ({ props }) => {
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress}>
        <Text {...props}>Press me</Text>
      </Pressable>,
    );

    await userEvent.setup().press(screen.getByText('Press me'));
    await fireEvent.press(screen.getByText('Press me'));

    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test('press on Pressable throws when NODE_ENV is not "test", because its press callbacks are not available', async () => {
    process.env = { ...originalEnv, NODE_ENV: 'development' };
    await render(<Pressable testID="pressable" onPress={jest.fn()} />);
    const pressable = screen.getByTestId('pressable');

    const message = 'needs NODE_ENV to be "test", but it is "development"';
    await expect(userEvent.setup().press(pressable)).rejects.toThrow(message);
    await expect(fireEvent.press(pressable)).rejects.toThrow(message);
  });
});
