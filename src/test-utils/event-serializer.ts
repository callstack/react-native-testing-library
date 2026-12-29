import { isObject } from '../helpers/object';
import { EventEntry } from './events';

export function test(value: unknown): boolean {
  return value instanceof EventEntry;
}

export function print(entry: EventEntry, printChild: (value: unknown) => string): string {
  const { name, payload } = entry;
  const printedPayload =
    isObject(payload) && isObject(payload.nativeEvent)
      ? { nativeEvent: omitEventSystemTouchFields(payload.nativeEvent) }
      : payload;
  return printChild({ name, payload: printedPayload });
}

function omitEventSystemTouchFields(nativeEvent: object): object {
  if (!('changedTouches' in nativeEvent)) {
    return nativeEvent;
  }

  const sharedFields: Record<string, unknown> = { ...nativeEvent };
  delete sharedFields.changedTouches;
  delete sharedFields.touches;
  delete sharedFields.timestamp;
  return sharedFields;
}
