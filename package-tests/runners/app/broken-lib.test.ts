import { version } from 'broken-lib';

test('an export that throws does not break the other exports', () => {
  expect(version).toBe(1);
});
