import { getPlainValue } from 'plain-lib';
import * as React from 'react';
import { Insets } from 'ui-lib';

import { render, screen } from '../../..';

test('`jest.mock()` in a setup file changes the imports of the app and of React Native packages', async () => {
  expect(getPlainValue()).toBe('mocked value');

  await render(<Insets />);
  expect(screen.getByText('mocked insets mocked value')).toBeOnTheScreen();
});
