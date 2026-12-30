/** Adds `jest.replaceProperty`, which only Jest has, to the `jest` object of another runner. */
export function withReplaceProperty<T extends { restoreAllMocks: () => unknown }>(runner: T) {
  const { restoreAllMocks } = runner;
  const restoreCallbacks: (() => void)[] = [];

  return {
    ...runner,
    replaceProperty(object: object, key: PropertyKey, value: unknown) {
      const descriptor = Object.getOwnPropertyDescriptor(object, key)!;
      restoreCallbacks.push(() => Object.defineProperty(object, key, descriptor));
      Object.defineProperty(object, key, { configurable: true, value, writable: true });
    },
    restoreAllMocks() {
      restoreCallbacks.splice(0).forEach((restore) => restore());
      return restoreAllMocks();
    },
  };
}
