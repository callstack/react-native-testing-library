import * as matchers from '@testing-library/react-native/matchers';
import { render, screen } from '@testing-library/react-native/pure';
import * as React from 'react';
import { View } from 'react-native';

test('does not extend Jest matchers', async () => {
  await render(<View testID="view" />);
  expect(() => expect(screen.getByTestId('view')).toBeOnTheScreen()).toThrow(TypeError);
});

test('does not clean up after each test', () => {
  expect(screen.getByTestId('view')).toBeTruthy();
});

test('matchers entry works with `expect.extend`', () => {
  expect.extend(matchers);
  expect(screen.getByTestId('view')).toBeOnTheScreen();
});
