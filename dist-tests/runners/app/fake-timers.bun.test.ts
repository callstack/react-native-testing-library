import { expect, jest, test, vi } from 'bun:test';

test.each([jest, vi])('fake timers of Bun do not fake `requestAnimationFrame`', (timers) => {
  const { requestAnimationFrame } = globalThis;
  timers.useFakeTimers();
  expect(globalThis.requestAnimationFrame).toBe(requestAnimationFrame);
  timers.useRealTimers();
});
