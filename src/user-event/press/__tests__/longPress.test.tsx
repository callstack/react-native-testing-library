import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { userEvent } from '../..';
import { render, screen } from '../../..';
import { TouchableHighlight, TouchableOpacity } from '../../../test-utils/deprecated-components';
import { isModernEventSystem } from '../../../test-utils/event-system';
import {
  createEventLogger,
  getEventsNames,
  getTouchEventPayloads,
} from '../../../test-utils/events';

describe('userEvent.longPress with fake timers', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(0);
  });

  test('works on Pressable without holding the touch (legacy: holds it for 500 ms)', async () => {
    const { events, logEvent } = createEventLogger();
    const user = userEvent.setup();

    await render(
      <Pressable
        onPress={logEvent('press')}
        onPressIn={logEvent('pressIn')}
        onPressOut={logEvent('pressOut')}
        onLongPress={logEvent('longPress')}
        testID="pressable"
      />,
    );

    await user.longPress(screen.getByTestId('pressable'));
    expect(getEventsNames(events)).toEqual(['pressIn', 'longPress', 'pressOut']);
    const touch = {
      identifier: 0,
      locationX: 0,
      locationY: 0,
      pageX: 0,
      pageY: 0,
      target: 0,
      timestamp: 0,
    };
    // External fact: React Native passes the touch in the touch arrays.
    expect(getTouchEventPayloads(events)[0].nativeEvent).toEqual({
      ...touch,
      changedTouches: isModernEventSystem() ? [touch] : [],
      touches: isModernEventSystem() ? [touch] : [],
    });
    expect(getTouchEventPayloads(events).map((payload) => payload.nativeEvent.timestamp)).toEqual([
      0,
      0,
      isModernEventSystem() ? 0 : 500,
    ]);
  });

  test('passes the responder grant event to onPressIn and onLongPress, the release event to onPressOut and onPress', async () => {
    const { events, logEvent } = createEventLogger();
    const user = userEvent.setup();

    await render(
      <Pressable
        onPress={logEvent('press')}
        onPressIn={logEvent('pressIn')}
        onPressOut={logEvent('pressOut')}
        onLongPress={logEvent('longPress')}
        testID="pressable"
      />,
    );

    await user.longPress(screen.getByTestId('pressable'));
    await user.press(screen.getByTestId('pressable'));
    const [pressIn, longPress, pressOut, , pressOut2, press] = getTouchEventPayloads(events);
    expect(longPress).toBe(pressIn);
    expect(pressIn.dispatchConfig).toMatchObject({ registrationName: 'onResponderGrant' });
    expect(pressOut.dispatchConfig).toMatchObject({ registrationName: 'onResponderRelease' });
    expect(press).toBe(pressOut2);
  });

  test('calls onLongPress without currentTarget (legacy: stub events)', async () => {
    const currentTargets: unknown[] = [];
    const user = userEvent.setup();

    await render(
      <Pressable
        testID="pressable"
        onLongPress={(event) => {
          currentTargets.push(event.currentTarget);
        }}
      />,
    );

    await user.longPress(screen.getByTestId('pressable'));
    if (!isModernEventSystem()) return;

    // External fact: in React Native, Pressability calls `onLongPress` from a timer, after the
    // dispatch of the responder grant event.
    expect(currentTargets).toEqual([null]);
  });

  test('works on TouchableOpacity', async () => {
    const mockOnPress = jest.fn();

    await render(
      <TouchableOpacity onPress={mockOnPress}>
        <Text>press me</Text>
      </TouchableOpacity>,
    );

    await userEvent.longPress(screen.getByText('press me'));
    expect(mockOnPress).toHaveBeenCalled();
  });

  test('works on TouchableHighlight', async () => {
    const mockOnPress = jest.fn();

    await render(
      <TouchableHighlight onPress={mockOnPress}>
        <Text>press me</Text>
      </TouchableHighlight>,
    );

    await userEvent.longPress(screen.getByText('press me'));
    expect(mockOnPress).toHaveBeenCalled();
  });

  test('works on Text', async () => {
    const { events, logEvent } = createEventLogger();

    await render(
      <Text
        onPress={logEvent('press')}
        onPressIn={logEvent('pressIn')}
        onPressOut={logEvent('pressOut')}
        onLongPress={logEvent('longPress')}
      >
        press me
      </Text>,
    );

    await userEvent.longPress(screen.getByText('press me'));
    expect(getEventsNames(events)).toEqual(['pressIn', 'longPress', 'pressOut']);
  });

  test('works with testOnly_onPress handlers', async () => {
    const { events, logEvent } = createEventLogger();
    const user = userEvent.setup();
    const testOnlyPressProps = {
      testOnly_onPress: logEvent('press'),
      testOnly_onPressIn: logEvent('pressIn'),
      testOnly_onPressOut: logEvent('pressOut'),
      testOnly_onLongPress: logEvent('longPress'),
    };

    await render(<View testID="subject" {...testOnlyPressProps} />);

    await user.longPress(screen.getByTestId('subject'));
    expect(getEventsNames(events)).toEqual(['pressIn', 'longPress', 'pressOut']);
  });

  test('calls onLongPress if the delayLongPress is the default one', async () => {
    const { logEvent, events } = createEventLogger();
    const user = userEvent.setup();

    await render(
      <Pressable onPress={logEvent('press')} onLongPress={logEvent('longPress')}>
        <Text>press me</Text>
      </Pressable>,
    );
    await user.longPress(screen.getByText('press me'));

    expect(getEventsNames(events)).toEqual(['longPress']);
  });

  test('calls onLongPress when duration is greater than specified delayLongPress', async () => {
    const mockOnLongPress = jest.fn();
    const mockOnPress = jest.fn();
    const user = userEvent.setup();

    await render(
      <Pressable delayLongPress={800} onLongPress={mockOnLongPress} onPress={mockOnPress}>
        <Text>press me</Text>
      </Pressable>,
    );

    await user.longPress(screen.getByText('press me'), {
      duration: 1000,
    });

    expect(mockOnLongPress).toHaveBeenCalled();
    expect(mockOnPress).not.toHaveBeenCalled();
  });

  test('calls onLongPress without a duration whatever the delayLongPress (legacy: holds for 500 ms, so does not reach a longer delayLongPress)', async () => {
    const mockOnLongPress = jest.fn();
    const mockOnPress = jest.fn();
    const user = userEvent.setup();

    await render(
      <Pressable delayLongPress={1000} onLongPress={mockOnLongPress} onPress={mockOnPress}>
        <Text>press me</Text>
      </Pressable>,
    );
    await user.longPress(screen.getByText('press me'));

    expect(mockOnLongPress).toHaveBeenCalledTimes(isModernEventSystem() ? 1 : 0);
    expect(mockOnPress).toHaveBeenCalledTimes(isModernEventSystem() ? 0 : 1);
  });

  test('does not calls onPress when onLongPress is called', async () => {
    const mockOnLongPress = jest.fn();
    const mockOnPress = jest.fn();
    const user = userEvent.setup();

    await render(
      <Pressable onLongPress={mockOnLongPress} onPress={mockOnPress}>
        <Text>press me</Text>
      </Pressable>,
    );
    await user.longPress(screen.getByText('press me'));

    expect(mockOnLongPress).toHaveBeenCalled();
    expect(mockOnPress).not.toHaveBeenCalled();
  });

  test('longPress is accessible directly in userEvent', async () => {
    const mockOnLongPress = jest.fn();

    await render(
      <Pressable onLongPress={mockOnLongPress}>
        <Text>press me</Text>
      </Pressable>,
    );

    await userEvent.longPress(screen.getByText('press me'));

    expect(mockOnLongPress).toHaveBeenCalled();
  });

  test('calls onPress instead of onLongPress when duration is shorter than the default delay', async () => {
    const { events, logEvent } = createEventLogger();
    const user = userEvent.setup();

    await render(
      <Pressable
        onPress={logEvent('press')}
        onPressIn={logEvent('pressIn')}
        onPressOut={logEvent('pressOut')}
        onLongPress={logEvent('longPress')}
        testID="pressable"
      />,
    );

    await user.longPress(screen.getByTestId('pressable'), { duration: 50 });
    // External fact: Pressability delays `onPressOut` of a touch shorter than 130 ms, so it comes
    // after `onPress`. The modern event system does not run this timer.
    expect(getEventsNames(events)).toEqual(
      isModernEventSystem() ? ['pressIn', 'pressOut', 'press'] : ['pressIn', 'press', 'pressOut'],
    );
    expect(getTouchEventPayloads(events).at(-1)?.nativeEvent.timestamp).toBe(50);
  });

  test.each([
    { delays: {}, duration: 499, expected: ['press'] },
    { delays: {}, duration: 500, expected: ['longPress'] },
    { delays: { delayLongPress: 200 }, duration: 199, expected: ['press'] },
    { delays: { delayLongPress: 200 }, duration: 200, expected: ['longPress'] },
    { delays: { delayLongPress: 1000 }, duration: 999, expected: ['press'] },
    { delays: { delayLongPress: 1000 }, duration: 1000, expected: ['longPress'] },
    { delays: { delayPressIn: 200 }, duration: 499, expected: ['press'] },
    { delays: { delayPressIn: 200 }, duration: 500, expected: ['longPress'] },
    { delays: { delayLongPress: 400, delayPressIn: 200 }, duration: 599, expected: ['press'] },
    { delays: { delayLongPress: 400, delayPressIn: 200 }, duration: 600, expected: ['longPress'] },
  ])(
    'calls $expected for a touch of $duration ms with $delays',
    async ({ delays, duration, expected }) => {
      const { events, logEvent } = createEventLogger();
      const user = userEvent.setup();

      await render(
        <TouchableOpacity
          {...delays}
          onPress={logEvent('press')}
          onLongPress={logEvent('longPress')}
        >
          <Text>press me</Text>
        </TouchableOpacity>,
      );

      await user.longPress(screen.getByText('press me'), { duration });
      expect(getEventsNames(events)).toEqual(expected);
    },
  );

  test('uses the default delay for Text', async () => {
    const { events, logEvent } = createEventLogger();
    if (!isModernEventSystem()) return;

    await render(
      <Text onPress={logEvent('press')} onLongPress={logEvent('longPress')}>
        press me
      </Text>,
    );

    await userEvent.longPress(screen.getByText('press me'), { duration: 499 });
    await userEvent.longPress(screen.getByText('press me'), { duration: 500 });
    expect(getEventsNames(events)).toEqual(['press', 'longPress']);
  });
});
