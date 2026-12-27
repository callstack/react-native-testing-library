import * as React from 'react';
import { Text, View } from 'react-native';

import { render, screen } from '../..';
import { getEventHandlerFromProps, normalizeEventType } from '../handler';

test('getEventHandlerFromProps strict mode', async () => {
  const onPress = jest.fn();
  const testOnlyOnPress = jest.fn();

  await render(
    <View>
      <Text testID="regular" onPress={onPress} />
      {/* @ts-expect-error Intentionally passing such props */}
      <View testID="testOnly" testOnly_onPress={testOnlyOnPress} />
      {/* @ts-expect-error Intentionally passing such props */}
      <View testID="both" onPress={onPress} testOnly_onPress={testOnlyOnPress} />
    </View>,
  );

  const regular = screen.getByTestId('regular');
  const testOnly = screen.getByTestId('testOnly');
  const both = screen.getByTestId('both');

  expect(getEventHandlerFromProps(regular.props, 'press')).toBe(onPress);
  expect(getEventHandlerFromProps(testOnly.props, 'press')).toBe(testOnlyOnPress);
  expect(getEventHandlerFromProps(both.props, 'press')).toBe(onPress);

  expect(getEventHandlerFromProps(regular.props, 'onPress')).toBe(onPress);
  expect(getEventHandlerFromProps(testOnly.props, 'onPress')).toBe(testOnlyOnPress);
  expect(getEventHandlerFromProps(both.props, 'onPress')).toBe(onPress);
});

test('getEventHandlerFromProps does not treat event names starting with "on" as prefixed', async () => {
  const onOnline = jest.fn();
  // @ts-expect-error Intentionally passing such props
  await render(<View testID="view" onOnline={onOnline} />);

  expect(getEventHandlerFromProps(screen.getByTestId('view').props, 'online')).toBe(onOnline);
});

test('getEventHandlerFromProps matchUnprefixedName option', async () => {
  const onPress = jest.fn();
  const testOnlyOnPress = jest.fn();

  await render(
    <View>
      <Text testID="regular" onPress={onPress} />
      {/* @ts-expect-error Intentionally passing such props */}
      <View testID="testOnly" testOnly_onPress={testOnlyOnPress} />
      {/* @ts-expect-error Intentionally passing such props */}
      <View testID="both" onPress={onPress} testOnly_onPress={testOnlyOnPress} />
    </View>,
  );

  const regular = screen.getByTestId('regular');
  const testOnly = screen.getByTestId('testOnly');
  const both = screen.getByTestId('both');

  expect(getEventHandlerFromProps(regular.props, 'press', { matchUnprefixedName: true })).toBe(
    onPress,
  );
  expect(getEventHandlerFromProps(testOnly.props, 'press', { matchUnprefixedName: true })).toBe(
    testOnlyOnPress,
  );
  expect(getEventHandlerFromProps(both.props, 'press', { matchUnprefixedName: true })).toBe(
    onPress,
  );

  expect(getEventHandlerFromProps(regular.props, 'onPress', { matchUnprefixedName: true })).toBe(
    onPress,
  );
  expect(getEventHandlerFromProps(testOnly.props, 'onPress', { matchUnprefixedName: true })).toBe(
    testOnlyOnPress,
  );
  expect(getEventHandlerFromProps(both.props, 'onPress', { matchUnprefixedName: true })).toBe(
    onPress,
  );
});

test('getEventHandlerFromProps matchUnprefixedName option matches handlers named without the `on*` prefix', async () => {
  const press = jest.fn();
  const testOnlyPress = jest.fn();

  await render(
    <View>
      {/* @ts-expect-error Intentionally passing such props */}
      <View testID="regular" press={press} />
      {/* @ts-expect-error Intentionally passing such props */}
      <View testID="testOnly" testOnly_press={testOnlyPress} />
    </View>,
  );

  const regular = screen.getByTestId('regular');
  const testOnly = screen.getByTestId('testOnly');

  expect(getEventHandlerFromProps(regular.props, 'press', { matchUnprefixedName: true })).toBe(
    press,
  );
  expect(getEventHandlerFromProps(testOnly.props, 'press', { matchUnprefixedName: true })).toBe(
    testOnlyPress,
  );

  expect(getEventHandlerFromProps(regular.props, 'press')).toBeUndefined();
  expect(getEventHandlerFromProps(testOnly.props, 'press')).toBeUndefined();
});

test('normalizeEventType strips the `on*` prefix', () => {
  expect(normalizeEventType('onLayout')).toBe('layout');
  expect(normalizeEventType('onChangeText')).toBe('changeText');
  expect(normalizeEventType('layout')).toBe('layout');
  expect(normalizeEventType('changeText')).toBe('changeText');
  expect(normalizeEventType('once')).toBe('once');
  expect(normalizeEventType('on')).toBe('on');
});

test('getEventHandlerFromProps does not read other props when it finds the "on*" handler', () => {
  const onKey = jest.fn();
  const readKey = jest.fn();
  const props = {
    onKey,
    get key() {
      return readKey();
    },
  };

  expect(getEventHandlerFromProps(props, 'key', { matchUnprefixedName: true })).toBe(onKey);
  expect(readKey).not.toHaveBeenCalled();
});
