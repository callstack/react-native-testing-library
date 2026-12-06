import type { EventProps } from '../types';

/**
 * Deep merges custom props into a built event, so tests can override only the fields they need.
 * Nested objects are merged, other values (including arrays) are replaced. Mutates and returns
 * the passed event.
 */
export function mergeEventProps<T extends object>(event: T, eventProps?: EventProps): T {
  if (eventProps) {
    mergeInto(event as EventProps, eventProps);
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

function isObject(value: unknown): value is EventProps {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
