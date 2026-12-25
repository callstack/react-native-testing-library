import { expect, test } from '@jest/globals';
import * as React from 'react';
import { Text } from 'react-native';

import { render, screen } from '../..';

declare module 'expect' {
  interface Matchers<R extends void | Promise<void>, T = unknown> {
    toBeThirdPartyMatcher(): R;
  }
}

test('matchers pass typecheck on @jest/globals expect next to a third-party augmentation', async () => {
  await render(<Text>Hello</Text>);
  const element = screen.getByText('Hello');
  expect(element).toBeOnTheScreen();
  expect(element).toHaveTextContent('Hello');
  expect(element).not.toBeDisabled();
});
