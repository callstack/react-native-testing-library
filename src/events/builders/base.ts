import type { BaseSyntheticEvent } from 'react';

type NonStandardEventMethods = {
  isPersistent: () => boolean;
};

type BaseEvent = Partial<BaseSyntheticEvent<object, unknown, unknown>> & NonStandardEventMethods;

/**
 * Builds base synthetic event stub, with prop values as inspected in RN runtime.
 *
 * @see https://react.dev/reference/react-dom/components/common#react-event-object-methods
 */
export function baseSyntheticEvent(): BaseEvent {
  return {
    currentTarget: {},
    target: {},
    preventDefault: () => {},
    isDefaultPrevented: () => false,
    stopPropagation: () => {},
    isPropagationStopped: () => false,
    persist: () => {},
    isPersistent: () => false,
    timeStamp: 0,
  };
}
