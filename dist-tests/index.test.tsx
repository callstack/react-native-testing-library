import {
  configure,
  render,
  resetToDefaults,
  screen,
  userEvent,
} from '@testing-library/react-native';
import * as pure from '@testing-library/react-native/pure';
import * as React from 'react';
import { Pressable, Text, View } from 'react-native';

afterEach(() => {
  resetToDefaults();
});

test('renders, handles events and extends Jest matchers', async () => {
  const onPress = jest.fn();
  await render(
    <Pressable role="button" onPress={onPress}>
      <Text>Save</Text>
    </Pressable>,
  );

  const button = screen.getByRole('button', { name: 'Save' });
  await userEvent.setup().press(button);

  expect(onPress).toHaveBeenCalledTimes(1);
  expect(button).toBeOnTheScreen();
  expect(button).toHaveTextContent('Save');
});

// Whichever test runs second checks that the first one was cleaned up.
test.each(['first', 'second'])('starts the %s test without a rendered view', async () => {
  expect(() => screen.root).toThrow('`render` function has not been called');
  await render(<View />);
});

test('shares state with the pure entry', async () => {
  configure({ defaultIncludeHiddenElements: true });
  await pure.render(<View testID="hidden" style={{ display: 'none' }} />);

  expect(pure.screen).toBe(screen);
  expect(screen.getByTestId('hidden')).toBe(pure.screen.getByTestId('hidden'));
});

test('exposes typed results', async () => {
  const result = await render(<View testID="view" />);

  // @ts-expect-error `getByTestId` needs an argument. Fails if the published types resolve to `any`.
  expect(() => result.getByTestId()).toThrow();
});
