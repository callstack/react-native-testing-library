import type { SnapshotSerializer } from 'bun:test';
import { afterEach, expect, jest, mock } from 'bun:test';
import { stripVTControlCharacters } from 'node:util';

import * as eventSerializer from '../../src/test-utils/event-serializer';
import { withReplaceProperty } from './replace-property';
import { print } from './snapshot-format';

// External fact: Bun gives `undefined` for the named exports of `pretty-format/build/index.mjs`. This
// affects only tests that import `src`: the built package uses `require`.
// oxlint-disable-next-line typescript/no-require-imports -- the CommonJS file has the correct exports
const prettyFormat = require('pretty-format') as typeof import('pretty-format');
void mock.module('pretty-format', () => ({ ...prettyFormat, default: prettyFormat.format }));

// The test suite of this repository uses the full `jest` object. Users do not need this file.
Object.assign(jest, withReplaceProperty(jest), { mocked: (value: unknown) => value });

afterEach(() => {
  jest.clearAllMocks();
});

// The snapshots in this repository have no colors
const withoutColors: SnapshotSerializer = {
  print: (value) => `"${stripVTControlCharacters(value as string)}"`,
  test: (value) => typeof value === 'string' && value !== stripVTControlCharacters(value),
};
expect.addSnapshotSerializer(withoutColors);
expect.addSnapshotSerializer(eventSerializer as SnapshotSerializer);

// Bun prints function names and the header of a matcher in a different way than Jest. These matchers
// use the same formatter as Jest, to compare the inline snapshots in this repository.
expect.extend({
  toMatchInlineSnapshot: (received: unknown, snapshot: string) =>
    compare(print(received), snapshot),
  toThrowErrorMatchingInlineSnapshot(received: unknown, snapshot: string) {
    return compare(print(getErrorMessage(received)), snapshot);
  },
});

function getErrorMessage(received: unknown) {
  if (typeof received !== 'function') {
    return withoutBunHeader((received as Error).message);
  }
  try {
    received();
  } catch (error) {
    return withoutBunHeader((error as Error).message);
  }
  throw new Error('The function did not throw');
}

// Bun adds its own header, such as `expect(received).toBeBusy()`, before the message of a matcher
function withoutBunHeader(message: string) {
  return stripVTControlCharacters(message).replace(
    /^expect\(received\)\.\w+\([^)]*\)\n\n(?=expect\()/,
    '',
  );
}

function compare(actual: string, snapshot: string) {
  return {
    message: () => `Snapshot mismatch\n--- expected\n${dedent(snapshot)}\n--- received\n${actual}`,
    pass: dedent(actual) === dedent(snapshot),
  };
}

function dedent(text: string) {
  const indentation = /^\n( *)\S/.exec(text)?.[1] ?? '';
  return text
    .split('\n')
    .map((line) => (line.startsWith(indentation) ? line.slice(indentation.length) : line))
    .join('\n')
    .trim();
}
