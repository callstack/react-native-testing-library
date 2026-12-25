import type { EventHandler } from './types';

export type EventHandlerOptions = {
  /** Include check for event handler named without adding `on*` prefix. */
  loose?: boolean;
};

export function getEventHandlerFromProps(
  props: Record<string, unknown>,
  eventType: string,
  options?: EventHandlerOptions,
): EventHandler | undefined {
  const handlerName = getEventHandlerName(eventType);
  const propNames = options?.loose
    ? [handlerName, eventType, `testOnly_${handlerName}`, `testOnly_${eventType}`]
    : [handlerName, `testOnly_${handlerName}`];

  for (const propName of propNames) {
    const value = props[propName];
    if (isEventHandler(value)) {
      return value;
    }
  }

  return undefined;
}

function isEventHandler(value: unknown): value is EventHandler {
  return typeof value === 'function';
}

/**
 * Returns the event type without the `on*` prefix, e.g. `onLayout` -> `layout`.
 * Note: `fireEvent` accepts event types with and without the prefix, so use this
 * before comparing event types.
 */
export function normalizeEventType(eventType: string) {
  if (hasOnPrefix(eventType)) {
    return eventType.charAt(2).toLowerCase() + eventType.slice(3);
  }

  return eventType;
}

export function getEventHandlerName(eventType: string) {
  if (hasOnPrefix(eventType)) {
    return eventType;
  }

  return `on${capitalizeFirstLetter(eventType)}`;
}

function hasOnPrefix(eventType: string) {
  return /^on[A-Z]/.test(eventType);
}

function capitalizeFirstLetter(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
