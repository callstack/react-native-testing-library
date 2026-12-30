import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { beforeEach, expect, vi } from 'vitest';

import { withReplaceProperty } from './replace-property';
import { print } from './snapshot-format';

// The test suite of this repository uses the `jest` global. Users do not need this file.
const { requireActual } = (globalThis as Record<symbol, any>)[
  Symbol.for('@testing-library/react-native/runtime')
];
Object.assign(globalThis, { jest: { ...withReplaceProperty(vi), requireActual } });

// Compares with the `.snap` files from Jest. Vitest uses other names and another format for its files.
const counters = new Map<string, number>();
beforeEach(() => {
  counters.clear();
});

expect.extend({
  toMatchSnapshot(received: unknown, hint?: string) {
    const { currentTestName = '', testPath = '' } = expect.getState();
    const name = [currentTestName.replaceAll(' > ', ' '), hint].filter(Boolean).join(': ');
    const count = (counters.get(name) ?? 0) + 1;
    counters.set(name, count);

    const expected = readSnapshots(testPath)[`${name} ${count}`];
    const actual = print(received);
    return {
      actual,
      expected: expected?.trim(),
      message: () =>
        expected === undefined
          ? `The Jest snapshot file has no snapshot "${name} ${count}"`
          : `Snapshot "${name} ${count}" does not match`,
      pass: expected?.trim() === actual,
    };
  },
});

function readSnapshots(testPath: string): Record<string, string | undefined> {
  const { base, dir } = path.parse(testPath);
  const exports = {};
  vm.runInNewContext(fs.readFileSync(path.join(dir, '__snapshots__', `${base}.snap`), 'utf8'), {
    exports,
  });
  return exports;
}
