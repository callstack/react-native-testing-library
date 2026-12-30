import path from 'node:path';

import { findReactNativePackages } from '../../../runners/managed-packages.js';
import { createResolver } from '../../../runners/runtime.js';

const projectRoot = import.meta.dirname;
const testFile = path.join(projectRoot, 'resolver.test.ts');

test('`defaultResolver` throws for a missing file, so a Jest resolver can try another request', () => {
  const resolver = createResolver({
    jestResolver: './jest-resolver.js',
    packages: [],
    platform: 'ios',
    projectRoot,
  });
  expect(resolver.resolveFilename('./file', testFile)).toBe(path.join(projectRoot, 'file.ios.ts'));
  expect(resolver.resolveFilename('./missing', testFile)).toBeUndefined();
});

test('the root of the tests can be a folder without a `package.json`', () => {
  expect(findReactNativePackages(path.join(projectRoot, 'features'))).toContain('ui-lib');
});

