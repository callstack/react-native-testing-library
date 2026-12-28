import * as matchers from '@testing-library/react-native/matchers';
import { render, screen } from '@testing-library/react-native/pure';
import * as React from 'react';
import { View } from 'react-native';

// Jest matchers are global in a test file, so this test has its own file.
test('works with `expect.extend`', async () => {
  expect.extend(matchers);

  await render(<View testID="view" />);
  expect(screen.getByTestId('view')).toBeOnTheScreen();
});
