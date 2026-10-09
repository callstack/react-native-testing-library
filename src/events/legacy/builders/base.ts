import type { BaseSyntheticEvent } from 'react';

// External fact: React Native events have `isPersistent`, but the React types do not declare it.
// https://react.dev/reference/react-dom/components/common#react-event-object-methods
type NonStandardEventMethods = {
  isPersistent: () => boolean;
};

type BaseEvent = Partial<BaseSyntheticEvent<object, unknown, unknown>> & NonStandardEventMethods;

export function baseSyntheticEvent(): BaseEvent {
  return {
    // External fact: these values were observed in the React Native runtime.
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

/** Wraps a `nativeEvent` in a legacy event object with `baseSyntheticEvent()` stubs. */
export function wrapNativeEvent<T extends object>(nativeEvent: T) {
  return { ...baseSyntheticEvent(), nativeEvent };
}
