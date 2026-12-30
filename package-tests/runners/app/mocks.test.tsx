import dualLib, * as dualLibExports from 'dual-lib';
import { getValues } from 'esm-consumer';
import { getPlainValue } from 'plain-lib';
import * as React from 'react';
import { Insets } from 'ui-lib';

import { render, screen } from '../../..';
import { getApiValue } from './api';

test('`jest.mock()` in a setup file changes the imports of the app and of React Native packages', async () => {
  expect(getPlainValue()).toBe('mocked value');

  await render(<Insets />);
  expect(screen.getByText('mocked insets mocked value')).toBeOnTheScreen();
});

test('`jest.mock()` in a setup file changes a package with separate ESM and CommonJS files', () => {
  expect(dualLib.getDualValue()).toBe('mocked dual value');
  expect(dualLibExports.getDualValue()).toBe('mocked dual value');
  expect(getValues()).toEqual(['mocked dual value', 'mocked dual value']);
});

test('an export that the mock does not have is `undefined`', () => {
  expect((dualLibExports as Record<string, unknown>).missing).toBeUndefined();
});

test('`jest.mock()` in a setup file changes the files of the app', () => {
  expect(getApiValue()).toBe('mocked API value');
});
