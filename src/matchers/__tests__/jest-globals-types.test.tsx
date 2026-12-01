// eslint-disable-next-line import/no-extraneous-dependencies
import { expect, test } from '@jest/globals';
import * as React from 'react';
import { Text } from 'react-native';

import { render, screen } from '../..';

// Simulates a third-party `expect` augmentation (e.g. `expo-router`).
declare module 'expect' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface Matchers<R extends void | Promise<void>, T = unknown> {
    toBeCustom(): R;
  }
}

// Type-level test: fails `yarn typecheck` if the augmentation drops our matchers.
test('matchers are typed on @jest/globals expect', async () => {
  await render(<Text>Hello</Text>);
  const element = screen.getByText('Hello');
  expect(element).toBeOnTheScreen();
  expect(element).toHaveTextContent('Hello');
  expect(element).not.toBeDisabled();
});
