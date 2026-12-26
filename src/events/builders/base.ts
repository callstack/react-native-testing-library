import type { BaseSyntheticEvent } from 'react';

type NonStandardEventMethods = {
  isPersistent: () => boolean;
};

type BaseEvent = Partial<BaseSyntheticEvent<object, unknown, unknown>> & NonStandardEventMethods;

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
