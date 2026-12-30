import * as conditionLib from 'condition-lib';
import { context } from 'condition-lib/context';
import { storage } from 'condition-lib/features/storage';
import { entry as nodeFirstEntry } from 'condition-lib/node-first';
import {
  conditionLib as conditionLibOfUiLib,
  entry as uiLibEntry,
  privateEntry as privateEntryOfUiLib,
  typescriptEntry as typescriptEntryOfUiLib,
} from 'condition-ui-lib';
import {
  conditionLib as conditionLibOfPlainLib,
  getButton,
  getContext,
  getNodeFirstEntry,
  getStorage,
} from 'plain-consumer';
import { button as plainButton } from 'platform-plain-lib/Button';
import { entry as typescriptEntry, plainButton as plainButtonOfUiLib } from 'platform-ui-lib';
import { button } from 'platform-ui-lib/Button';
import { button as nestedButton } from 'platform-ui-lib/nested';

const platform = process.env.TEST_PLATFORM ?? 'ios';

test('imports use the `react-native` condition of package exports', () => {
  expect(uiLibEntry).toBe('react-native');
  expect(conditionLib.entry).toBe('react-native');
  expect(storage).toBe('react-native');
});

test('imports in packages use the `react-native` condition of package exports', () => {
  expect(conditionLibOfUiLib.entry).toBe('react-native');
  expect(conditionLibOfPlainLib.entry).toBe('react-native');
  expect(getStorage()).toBe('react-native');
});

test('private imports of packages use the `react-native` condition', () => {
  expect(conditionLib.privateEntry).toBe('react-native');
  expect(privateEntryOfUiLib).toBe('react-native');
});

test('the `node` condition wins if the package lists it first, as in Jest 30', () => {
  expect(nodeFirstEntry).toBe('default');
  expect(getNodeFirstEntry()).toBe('default');
});

test('the app and the packages share one copy of a package with a `react-native` condition', () => {
  expect(conditionLib.identity).toBe(conditionLibOfUiLib.identity);
  expect(conditionLib.identity).toBe(conditionLibOfPlainLib.identity);
  expect(context.name).toBe('react-native');
  expect(getContext()).toBe(context);
});

test('a package can have a TypeScript entry without an extension', () => {
  expect(typescriptEntry).toBe('typescript');
  expect(typescriptEntryOfUiLib).toBe('typescript');
});

test('imports of package files use the platform extensions', () => {
  const uiButton = platform === 'android' ? 'android' : 'native';
  expect(button).toBe(uiButton);
  expect(nestedButton).toBe(uiButton);
  expect(plainButton).toBe(platform);
  expect(plainButtonOfUiLib).toBe(platform);
  expect(getButton()).toBe(platform);
});
