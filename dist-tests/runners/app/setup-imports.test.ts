import { getValue } from 'setup-consumer';
import { getValue as getEsmValue } from 'setup-esm-consumer';
import { getValues } from 'setup-ui-wrapper';

test('`jest.mock()` applies to packages that the same setup file imports', () => {
  expect(globalThis.setupValues).toEqual({ value: 'mocked value', esmValue: 'mocked value' });
  expect(getValue()).toBe('mocked value');
  expect(getEsmValue()).toBe('mocked value');
});

test('`jest.mock()` with `jest` from `@jest/globals` also applies to these packages', () => {
  const uiValues = ['mocked UI value', 'actual other UI value'];
  expect(globalThis.setupUiValues).toEqual(uiValues);
  expect(getValues()).toEqual(uiValues);
});
