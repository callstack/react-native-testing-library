import { getAutomockValue, version } from 'automock-lib';
import dualLib, * as dualLibExports from 'dual-lib';
import { getValues } from 'esm-consumer';
import { getEsmValue, getOtherEsmValue } from 'esm-lib';
import * as plainLib from 'plain-lib';
import { getPlainValue } from 'plain-lib';
import * as React from 'react';
import { Insets } from 'ui-lib';

import { render, screen } from '../../..';
import * as api from './api';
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

test('`jest.requireActual()` in a mock factory returns the actual module', () => {
  expect(plainLib.getOtherPlainValue()).toBe('other value with function');
  expect(dualLibExports.getOtherDualValue()).toBe('actual other CommonJS value');
  expect(getEsmValue()).toBe('mocked ESM value');
  expect(getOtherEsmValue()).toBe('actual ES module value');
  expect(api.getClientName()).toBe('actual client');
});

test('`jest.requireActual()` returns the actual module when a test calls a mock', () => {
  const { getActualPlainValue } = plainLib as unknown as Record<string, () => string>;
  const { getActualApiValue } = api as unknown as Record<string, () => string>;
  expect(getActualPlainValue()).toBe('actual value');
  expect(getActualApiValue()).toBe('actual API value');
});

test('`jest.mock()` without a factory mocks the functions of the actual module', () => {
  expect(getAutomockValue()).toBeUndefined();
  expect(getAutomockValue).toHaveBeenCalledTimes(1);
  expect(version).toBe(1);
});
