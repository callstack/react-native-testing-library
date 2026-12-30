import type { EventHandler } from './types';

type EventHandlerOptions = {
  matchUnprefixedName?: boolean;
};

export function getEventHandlerByEventType(
  props: Record<string, unknown>,
  eventType: string,
  options?: EventHandlerOptions,
): EventHandler | undefined {
  const eventHandlerName = getEventHandlerName(eventType);
  if (!options?.matchUnprefixedName) {
    return getEventHandlerByName(props, eventHandlerName);
  }

  return (
    getFunctionProp(props, eventHandlerName) ??
    getFunctionProp(props, eventType) ??
    getFunctionProp(props, `testOnly_${eventHandlerName}`) ??
    getFunctionProp(props, `testOnly_${eventType}`)
  );
}

export function hasPressEventHandler(props: Record<string, unknown>): boolean {
  return ['press', 'pressIn', 'pressOut', 'longPress'].some(
    (eventType) => getEventHandlerByEventType(props, eventType) != null,
  );
}

export function getEventHandlerByName(
  props: Record<string, unknown>,
  eventHandlerName: string,
): EventHandler | undefined {
  return (
    getFunctionProp(props, eventHandlerName) ??
    getFunctionProp(props, `testOnly_${eventHandlerName}`)
  );
}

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

function getFunctionProp(
  props: Record<string, unknown>,
  propName: string,
): EventHandler | undefined {
  const value = props[propName];
  return isEventHandler(value) ? value : undefined;
}

export function isEventHandler(value: unknown): value is EventHandler {
  return typeof value === 'function';
}

export function hasOnPrefix(eventType: string) {
  return /^on[A-Z]/.test(eventType);
}

function capitalizeFirstLetter(str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
