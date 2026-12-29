import type { TestInstance } from 'test-renderer';

import type { EventSystem } from '../config';
import { getConfig } from '../config';
import { normalizeModernFireEventArgs } from './fire-event-args';
import { fireEvent as legacyFireEvent } from './legacy/fire-event';
import type { CustomEventDispatch, KnownEventType } from './modern/event-types';
import type { FireEventData } from './modern/fire-event';
import { fireEvent as modernFireEvent } from './modern/fire-event';
import type { Register } from './register';
import type { EventProps, EventType, LayoutRectangle } from './shared/types';

type RegisteredEventSystem = Register extends { eventSystem: infer S extends EventSystem }
  ? S
  : 'legacy';

type LegacyFireEvent = {
  (instance: TestInstance, eventType: EventType, ...data: unknown[]): Promise<undefined>;
  changeText: (instance: TestInstance, text: string) => Promise<undefined>;
  press: (instance: TestInstance, eventProps?: EventProps) => Promise<void>;
  scroll: (instance: TestInstance, eventProps?: EventProps) => Promise<void>;
  layout: (instance: TestInstance, layout?: Partial<LayoutRectangle>) => Promise<void>;
};

type KnownEventName = KnownEventType | `on${Capitalize<KnownEventType>}`;

type CustomFireEventData = FireEventData & { dispatch: CustomEventDispatch };

type ChangeTextHint = 'Use fireEvent.changeText() or userEvent.type() instead.';

type ModernFireEventArgs<T extends string> = [T] extends [KnownEventName]
  ? [event?: FireEventData]
  : [T] extends ['changeText' | 'onChangeText']
    ? [event: ChangeTextHint | CustomFireEventData]
    : [event: CustomFireEventData];

type ModernFireEvent = {
  <T extends KnownEventName | (string & {})>(
    instance: TestInstance,
    eventType: T,
    ...args: ModernFireEventArgs<T>
  ): Promise<void>;
  changeText: (instance: TestInstance, text: string) => Promise<void>;
  press: (instance: TestInstance, event?: FireEventData) => Promise<void>;
  scroll: (instance: TestInstance, event?: FireEventData) => Promise<void>;
  layout: (instance: TestInstance, layout?: Partial<LayoutRectangle>) => Promise<void>;
};

export type FireEvent = RegisteredEventSystem extends 'modern' ? ModernFireEvent : LegacyFireEvent;

async function fireEventImpl(
  instance: TestInstance,
  eventType: EventType,
  ...data: unknown[]
): Promise<undefined> {
  if (isModern()) {
    const args = normalizeModernFireEventArgs(instance, eventType, data, fireEventImpl);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- modern `fireEvent` validates the event at runtime
    await modernFireEvent(instance, args.eventType, args.event as FireEventData | undefined);
    return undefined;
  }

  return await legacyFireEvent(instance, eventType, ...data);
}

fireEventImpl.changeText = async (instance: TestInstance, text: string): Promise<undefined> => {
  if (isModern()) {
    await modernFireEvent.changeText(instance, text);
    return undefined;
  }

  return await legacyFireEvent.changeText(instance, text);
};

fireEventImpl.press = async (instance: TestInstance, eventProps?: EventProps): Promise<void> => {
  if (isModern()) {
    await modernFireEvent.press(instance, eventProps);
    return;
  }

  await legacyFireEvent.press(instance, eventProps);
};

fireEventImpl.scroll = async (instance: TestInstance, eventProps?: EventProps): Promise<void> => {
  if (isModern()) {
    await modernFireEvent.scroll(instance, eventProps);
    return;
  }

  await legacyFireEvent.scroll(instance, eventProps);
};

fireEventImpl.layout = async (
  instance: TestInstance,
  layout?: Partial<LayoutRectangle>,
): Promise<void> => {
  if (isModern()) {
    await modernFireEvent.layout(instance, layout);
    return;
  }

  await legacyFireEvent.layout(instance, layout);
};

function isModern() {
  return getConfig().eventSystem === 'modern';
}

// oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- necessary when `modern-types` changes `FireEvent`
const fireEvent = fireEventImpl as FireEvent;

export { fireEvent };
