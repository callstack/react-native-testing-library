import type { TestInstance } from 'test-renderer';

import { ErrorWithStack } from '../../helpers/errors';

export function ensureInstanceForEvent(
  instance: TestInstance,
  eventType: string,
  // oxlint-disable-next-line typescript/no-unsafe-function-type -- `Error.captureStackTrace` accepts any function
  callsite: Function,
) {
  if (instance == null) {
    throw new ErrorWithStack(
      `Unable to fire a "${eventType}" event. Please provide a host element.`,
      callsite,
    );
  }
}
