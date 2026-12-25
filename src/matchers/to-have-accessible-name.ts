import { matcherHint } from 'jest-matcher-utils';
import type { TestInstance } from 'test-renderer';

import { computeAccessibleName } from '../helpers/accessibility';
import type { TextMatch, TextMatchOptions } from '../matches';
import { matches } from '../matches';
import type { MatcherContext } from './utils';
import { checkHostElement, formatMessage } from './utils';

export function toHaveAccessibleName(
  this: MatcherContext,
  instance: TestInstance,
  expectedName?: TextMatch,
  options?: TextMatchOptions,
) {
  checkHostElement(instance, toHaveAccessibleName, this);

  const receivedName = computeAccessibleName(instance);
  const missingExpectedValue = arguments.length === 1;

  const pass = missingExpectedValue
    ? receivedName !== ''
    : expectedName != null
      ? matches(expectedName, receivedName, options?.normalizer, options?.exact)
      : false;

  return {
    pass,
    message: () => {
      return [
        formatMessage(
          matcherHint(`${this.isNot ? '.not' : ''}.toHaveAccessibleName`, 'instance', ''),
          {
            label: `Expected instance ${this.isNot ? 'not to' : 'to'} have accessible name`,
            value: expectedName,
          },
          { label: 'Received', value: receivedName },
        ),
      ].join('\n');
    },
  };
}
