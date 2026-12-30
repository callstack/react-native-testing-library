import type { TestInstance } from 'test-renderer';

import { ErrorWithStack } from '../helpers/errors';
import { logger } from '../helpers/logger';
import { ensureInstanceForEvent } from './shared/assertions';
import { hasOnPrefix, normalizeEventType } from './shared/handler';

type NormalizedFireEventArgs = {
  eventType: string;
  event: unknown;
};

export function normalizeModernFireEventArgs(
  instance: TestInstance,
  eventType: string,
  args: unknown[],
  // oxlint-disable-next-line typescript/no-unsafe-function-type -- `Error.captureStackTrace` accepts any function
  callsite: Function,
): NormalizedFireEventArgs {
  const normalizedType = normalizeEventType(eventType);
  ensureInstanceForEvent(instance, normalizedType, callsite);
  ensureAtMostOneEventArg(normalizedType, args, callsite);
  warnOnPrefix(eventType);
  return { eventType: normalizedType, event: args[0] };
}

function ensureAtMostOneEventArg(
  eventType: string,
  args: unknown[],
  // oxlint-disable-next-line typescript/no-unsafe-function-type -- `Error.captureStackTrace` accepts any function
  callsite: Function,
): void {
  if (args.length > 1) {
    throw new ErrorWithStack(
      `Unable to fire a "${eventType}" event. Expected a single event object, ` +
        `received ${args.length} arguments. To call a handler prop with custom arguments, ` +
        'use UNSAFE_invokeHandler().',
      callsite,
    );
  }
}

function warnOnPrefix(eventType: string): void {
  if (!hasOnPrefix(eventType)) {
    return;
  }

  const unprefixedType = normalizeEventType(eventType);
  logger.warn(
    `Passing event types with the "on" prefix ("${eventType}") to fireEvent is deprecated and ` +
      'will be removed in the next major release. ' +
      `Use "${unprefixedType}" instead, e.g. fireEvent(element, '${unprefixedType}', { nativeEvent: {} }).`,
  );
}
