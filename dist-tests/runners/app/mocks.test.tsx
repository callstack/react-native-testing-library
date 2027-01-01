import { API_URL } from '@env';
import getMissing from '@react-native/missing';
import { getAutomockValue, version } from 'automock-lib';
import { getEnvUrl as getEnvUrlInUiLib } from 'condition-ui-lib';
import dualLib, * as dualLibExports from 'dual-lib';
import { getEnvUrl as getEnvUrlInEsmLib, getValues } from 'esm-consumer';
import { getEsmValue, getOtherEsmValue } from 'esm-lib';
import list from 'list-lib';
import * as names from 'names-lib';
import { getEnvUrl as getEnvUrlInPlainLib } from 'plain-consumer';
import * as plainLib from 'plain-lib';
import { getPlainValue } from 'plain-lib';
import * as React from 'react';
import text from 'text-lib';
import { Insets } from 'ui-lib';

import { render, screen } from '../../..';
import * as api from './api';
import { getApiValue } from './api';
import { getConfig } from './features/config';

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

test('`jest.mock()` with `virtual: true` adds a module that does not exist', () => {
  expect(API_URL).toBe('virtual URL');
  expect(getEnvUrlInPlainLib()).toBe('virtual URL');
  expect(getEnvUrlInEsmLib()).toBe('virtual URL');
  expect(getEnvUrlInUiLib()).toBe('virtual URL');
  expect(getMissing()).toBe('virtual React Native module');
  expect(getConfig()).toBe('virtual config');
});

test('a mock factory can return a string, an array, or an object with any keys', () => {
  expect(text).toBe('mocked text');
  expect(list).toEqual(['mocked item']);
  expect((names as Record<string, unknown>)['not-an-identifier']).toBe('mocked value');
});
