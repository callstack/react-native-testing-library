import { render, screen } from '@testing-library/react-native/pure';
import * as React from 'react';
import { View } from 'react-native';

test('does not extend Jest matchers', () => {
  expect(expect(null)).not.toHaveProperty('toBeOnTheScreen');
});

describe('without auto-cleanup', () => {
  beforeAll(async () => {
    await render(<View testID="view" />);
  });

  // Whichever test runs second checks that the first one did not clean up.
  test.each(['first', 'second'])('keeps the rendered view in the %s test', () => {
    expect(screen.getByTestId('view')).toBeTruthy();
  });
});
