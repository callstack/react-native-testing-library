import { isObject } from '../../helpers/object';
import type { EventProps } from './types';

export function mergeEventProps<T extends EventProps>(
  event: T,
  ...eventProps: Array<EventProps | undefined>
): T {
  for (const props of eventProps) {
    if (props) {
      mergeInto(event, props);
    }
  }

  return event;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function mergeInto(target: EventProps, source: EventProps) {
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }

    const sourceValue = source[key];
    const targetValue = target[key];
    if (isObject(sourceValue) && isObject(targetValue)) {
      mergeInto(targetValue, sourceValue);
    } else {
      target[key] = sourceValue;
    }
  }
}
