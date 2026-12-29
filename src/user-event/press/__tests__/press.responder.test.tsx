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

  test('press on Pressable throws when NODE_ENV is not "test", because its press callbacks are not available', async () => {
    process.env = { ...originalEnv, NODE_ENV: 'development' };
    await render(<Pressable testID="pressable" onPress={jest.fn()} />);
    const pressable = screen.getByTestId('pressable');

    const message = 'needs NODE_ENV to be "test", but it is "development"';
    await expect(userEvent.setup().press(pressable)).rejects.toThrow(message);
    await expect(fireEvent.press(pressable)).rejects.toThrow(message);
  });
});
