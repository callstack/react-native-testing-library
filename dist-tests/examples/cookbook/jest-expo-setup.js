// `jest-expo` also replaces globals such as `fetch` and `URL`, so put the original ones back
const globals = Object.getOwnPropertyDescriptors(globalThis);
require('jest-expo/src/preset/setup.js');
for (const [name, descriptor] of Object.entries(globals)) {
  if (descriptor.configurable) {
    Object.defineProperty(globalThis, name, descriptor);
  }
}
