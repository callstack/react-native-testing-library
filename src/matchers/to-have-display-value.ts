import { matcherHint } from 'jest-matcher-utils';
import type { TestInstance } from 'test-renderer';

import { ErrorWithStack } from '../helpers/errors';
import { isHostTextInput } from '../helpers/host-component-names';
import { getTextInputValue } from '../helpers/text-input';
import type { TextMatch, TextMatchOptions } from '../matches';
import { matches } from '../matches';
import type { MatcherContext } from './utils';
import { checkHostElement, formatMessage } from './utils';

export function toHaveDisplayValue(
  this: MatcherContext,
  instance: TestInstance,
  expectedValue: TextMatch,
  options?: TextMatchOptions,
) {
  checkHostElement(instance, toHaveDisplayValue, this);

  if (!isHostTextInput(instance)) {
    throw new ErrorWithStack(
      `toHaveDisplayValue() works only with host "TextInput" instances. Passed instance has type "${instance.type}".`,
      toHaveDisplayValue,
    );
  }

  const receivedValue = getTextInputValue(instance);

  return {
    pass: matches(expectedValue, receivedValue, options?.normalizer, options?.exact),
    message: () => {
      return [
        formatMessage(
          matcherHint(`${this.isNot ? '.not' : ''}.toHaveDisplayValue`, 'instance', ''),
          {
            label: `Expected instance ${this.isNot ? 'not to' : 'to'} have display value`,
            value: expectedValue,
          },
          { label: 'Received', value: receivedValue },
        ),
      ].join('\n');
    },
  };
}
