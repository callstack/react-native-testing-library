import * as React from 'react';
import { Text } from 'react-native';

import { cleanup, render, screen } from '../../../pure';

afterEach(cleanup);

test('`screen` from the `pure` entry point changes with each `render()`', async () => {
  await render(<Text>First</Text>);
  expect(screen.getByText('First')).toBeTruthy();

  await render(<Text>Second</Text>);
  expect(screen.getByText('Second')).toBeTruthy();
});
