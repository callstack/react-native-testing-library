import { getName } from 'helper-lib';
import { getNameInPackage } from 'helper-lib/consumer';

test('a helper of a setup file can import files and call `jest.mock()`', () => {
  expect(getName()).toBe('mocked by a helper');
  expect(getNameInPackage()).toBe('mocked by a helper');
});
