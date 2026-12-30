import path from 'node:path';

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

