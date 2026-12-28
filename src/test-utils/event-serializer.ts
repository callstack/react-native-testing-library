import { isObject } from '../helpers/object';
import { EventEntry } from './events';

export function test(value: unknown): boolean {
  return value instanceof EventEntry;
}

export function print(entry: EventEntry, printChild: (value: unknown) => string): string {
  const { name, payload } = entry;
  const printedPayload =
    isObject(payload) && isObject(payload.nativeEvent)
      ? { nativeEvent: payload.nativeEvent }
      : payload;
  return printChild({ name, payload: printedPayload });
}
