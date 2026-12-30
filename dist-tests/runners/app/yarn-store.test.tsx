import { Label, conditionLib as conditionLibOfUiLib } from '@store/ui-lib';
import * as React from 'react';
import * as conditionLib from 'store-condition-lib';

import { render, screen } from '../../..';
import { getManagedFilesPattern } from '../../../runners/managed-packages.js';

const isManaged = (filename: string) =>
  getManagedFilesPattern(['@store/ui-lib', 'ui-lib']).test(filename);

test('packages in the store of Yarn load as React Native packages', async () => {
  await render(<Label />);
  expect(screen.getByText('Label')).toBeOnTheScreen();
});

test('packages in the store of Yarn use the `react-native` condition and have one copy', () => {
  expect(conditionLib.entry).toBe('react-native');
  expect(conditionLib.identity).toBe(conditionLibOfUiLib.identity);
});

test.each([
  '/app/node_modules/.store/react-native-virtual-0a1b2c3d4e/package/index.js',
  '/app/node_modules/.store/react-native-npm-0.89.0-rc.1-0a1b2c3d4e/package/index.js',
  'C:\\app\\node_modules\\.store\\react-native-patch-0a1b2c3d4e\\package\\index.js',
  '/app/node_modules/.store/@react-native-jest-preset-virtual-0a1b2c3d4e/package/jest/setup.js',
  '/app/node_modules/.store/@react-native-community-slider-npm-5.0.0-0a1b2c3d4e/package/index.js',
  '/app/node_modules/.store/@store-ui-lib-virtual-0a1b2c3d4e/package/index.js',
])('the runtime loads %s', (filename) => {
  expect(isManaged(filename)).toBe(true);
});

test.each([
  '/app/node_modules/.store/react-native-other-npm-1.0.0-0a1b2c3d4e/package/index.js',
  '/app/node_modules/.store/@sentry-react-native-virtual-0a1b2c3d4e/package/index.js',
  '/app/node_modules/.store/@react-native-babel-preset-virtual-0a1b2c3d4e/package/index.js',
  '/app/node_modules/.store/@react-native-codegen-virtual-0a1b2c3d4e/package/index.js',
  '/app/node_modules/.store/@react-native-metro-config-npm-0.89.1-0a1b2c3d4e/package/index.js',
])('the runtime does not load %s', (filename) => {
  expect(isManaged(filename)).toBe(false);
});
