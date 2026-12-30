// Internal path without a public contract, but Jest setup files of existing projects import it.
import '@testing-library/react-native/dist/matchers/extend-expect';

import { render, screen } from '@testing-library/react-native/pure';
import * as React from 'react';
import { View } from 'react-native';

test('extends Jest matchers', async () => {
  await render(<View testID="view" />);
  expect(screen.getByTestId('view')).toBeOnTheScreen();
});
