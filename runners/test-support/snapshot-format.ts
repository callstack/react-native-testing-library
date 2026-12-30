import { createRequire } from 'node:module';
import { stripVTControlCharacters } from 'node:util';

import * as eventSerializer from '../../src/test-utils/event-serializer';

const nodeRequire = createRequire(import.meta.url);

/** Prints a value in the format of the snapshots in this repository: the format of Jest, without colors. */
export function print(value: unknown) {
  // External fact: Bun gives `undefined` for the named exports of `pretty-format/build/index.mjs`.
  const { format, plugins } = nodeRequire('pretty-format') as typeof import('pretty-format');
  const text = format(value, {
    escapeString: false,
    indent: 2,
    plugins: [
      eventSerializer as import('pretty-format').Plugin,
      plugins.ReactTestComponent,
      plugins.ReactElement,
    ],
    printBasicPrototype: false,
    printFunctionName: false,
  });
  return stripVTControlCharacters(text);
}
