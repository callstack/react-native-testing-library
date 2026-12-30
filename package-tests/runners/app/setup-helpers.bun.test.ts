import { expect, jest, test } from 'bun:test';

import { mockTrack } from './setup-helpers/mocks';
import * as values from './setup-helpers/values';

test('a test gets the same copy of a helper that calls `jest.mock()`, and of its imports', () => {
  expect(mockTrack).toBe((globalThis as { helperMockTrack?: unknown }).helperMockTrack);
  expect(values).toBe((globalThis as { helperValues?: unknown }).helperValues);
  expect(jest.isMockFunction(mockTrack)).toBe(true);
});
