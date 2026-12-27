import { userEvent } from '../..';

type Methods = Record<string, (...args: never[]) => unknown>;

test('userEvent passes typecheck as a record of methods', () => {
  const methods: Methods = userEvent;
  expect(Object.values(methods).every((method) => typeof method === 'function')).toBe(true);
});
