import type { TestInstance } from 'test-renderer';

import { isInstanceMounted } from '../../helpers/component-tree';
import { isHostScrollView, isHostTextInput } from '../../helpers/host-component-names';
import { ensureInstanceForEvent } from '../shared/assertions';
import { isActiveTouchEventType, isScrollEventType, isTouchEventType } from '../shared/event-types';
import { getEventHandlerName } from '../shared/handler';
import { mergeEventProps } from '../shared/merge';
import { nativeState } from '../shared/native-state';
import {
  buildLayoutNativeEvent,
  buildScrollNativeEvent,
  buildTextChangeNativeEvent,
} from '../shared/payloads';
import type { LayoutRectangle } from '../shared/types';
import {
  getNativeStateEventProps,
  updateNativeStateFromEvent,
} from '../shared/update-native-state';
import { warnAboutUnmountedElement } from '../shared/warnings';
import { dispatchEvent } from './dispatch';
import { getEmittingTarget } from './emitting-target';
import type { CreateEventInit, NativeEventPayload } from './event';
import { createEvent, getEventInternals } from './event';
import type { PressabilityEventType } from './event-types';
import { isPressabilityEventType } from './event-types';
import { ensureEventType, validateChangeTextArgs, validateEventInit } from './fire-event-utils';
import {
  dispatchPressabilityEvent,
  ensurePressabilityConfigIsAvailable,
  findTouchResponder,
  getTouchPath,
} from './pressability';
import { createPressabilityEvent } from './responder-event';
import { getTextChangeDispatchOptions } from './text-change';
import { buildTouchPayload } from './touch-payload';
import {
  warnAboutDroppedEvent,
  warnAboutUnhandledEvent,
  warnAboutUnhandledPressabilityEvent,
} from './warnings';

export type FireEventData = CreateEventInit;

export async function fireEvent(
  instance: TestInstance,
  eventType: string,
  event: FireEventData = {},
): Promise<void> {
  ensureInstanceForEvent(instance, eventType, fireEvent);
  ensureEventType(eventType, event, fireEvent);

  const init = validateEventInit(eventType, event, fireEvent);
  if (isPressabilityEventType(eventType) && init.dispatch == null) {
    await firePressabilityEvent(instance, eventType, init);
    return;
  }

  await fireEventInternal(instance, eventType, init);
}

fireEvent.changeText = async (instance: TestInstance, text: string): Promise<void> => {
  ensureInstanceForEvent(instance, 'changeText', fireEvent.changeText);
  validateChangeTextArgs(instance, text, fireEvent.changeText);

  const selection = { start: text.length, end: text.length };
  const payload = buildTextChangeNativeEvent(text, selection);

  await fireEventInternal(instance, 'change', { nativeEvent: payload }, 'changeText');
};

fireEvent.press = async (instance: TestInstance, event: FireEventData = {}): Promise<void> => {
  ensureInstanceForEvent(instance, 'press', fireEvent.press);

  const init = validateEventInit('press', event, fireEvent.press);
  if (init.dispatch != null) {
    await fireEventInternal(instance, 'press', init);
    return;
  }

  await firePressabilityEvent(instance, 'press', init);
};

fireEvent.scroll = async (instance: TestInstance, event: FireEventData = {}): Promise<void> => {
  ensureInstanceForEvent(instance, 'scroll', fireEvent.scroll);

  const init = validateEventInit('scroll', event, fireEvent.scroll);
  await fireEventInternal(instance, 'scroll', init);
};

fireEvent.layout = async (
  instance: TestInstance,
  layout?: Partial<LayoutRectangle>,
): Promise<void> => {
  ensureInstanceForEvent(instance, 'layout', fireEvent.layout);
  await fireEventInternal(instance, 'layout', { nativeEvent: buildLayoutNativeEvent(layout) });
};

async function fireEventInternal(
  instance: TestInstance,
  eventType: string,
  init: CreateEventInit,
  reportedEventType?: string,
): Promise<void> {
  if (!isInstanceMounted(instance)) {
    warnAboutUnmountedElement(instance, reportedEventType ?? eventType);
    return;
  }

  const { target, droppedReason } = getEmittingTarget(instance, eventType, init);
  if (target == null) {
    warnAboutDroppedEvent(instance, eventType, droppedReason, reportedEventType);
    return;
  }

  const nativeEvent = buildNativeEvent(target, eventType, init);
  const event = createEvent(eventType, { ...init, nativeEvent });

  // External fact: a device updates its native views before it emits the event.
  const text = nativeEvent?.text;
  const changedText =
    eventType === 'change' && isHostTextInput(target) && typeof text === 'string' ? text : null;
  const hasUpdatedNativeState =
    changedText != null
      ? updateNativeStateFromEvent(target, 'changeText', changedText)
      : hasNativeStateForEvent(target, eventType) &&
        updateNativeStateFromEvent(target, eventType, event);
  const dispatchOptions =
    changedText != null ? getTextChangeDispatchOptions(changedText) : undefined;
  const hasCalledHandler = await dispatchEvent(target, event, dispatchOptions);
  if (!hasCalledHandler && !hasUpdatedNativeState) {
    const handlerName =
      reportedEventType != null ? getEventHandlerName(reportedEventType) : undefined;
    warnAboutUnhandledEvent(target, getEventInternals(event).typeConfig, handlerName);
  }
}

function hasNativeStateForEvent(target: TestInstance, eventType: string): boolean {
  return eventType !== 'layout' || isHostScrollView(target);
}

function buildNativeEvent(
  target: TestInstance,
  eventType: string,
  init: CreateEventInit,
): NativeEventPayload | undefined {
  if (init.dispatch != null) {
    return init.nativeEvent;
  }

  if (isTouchEventType(eventType)) {
    return buildTouchPayload(isActiveTouchEventType(eventType), init.nativeEvent);
  }

  if (isScrollEventType(eventType)) {
    return mergeEventProps(
      buildScrollNativeEvent(nativeState.contentOffsetForInstance.get(target)),
      getNativeStateEventProps(target, eventType),
      init.nativeEvent,
    );
  }

  return init.nativeEvent;
}

async function firePressabilityEvent(
  instance: TestInstance,
  eventType: PressabilityEventType,
  init: CreateEventInit,
): Promise<void> {
  const event = createPressabilityEvent(eventType, init);
  if (!isInstanceMounted(instance)) {
    warnAboutUnmountedElement(instance, eventType);
    return;
  }

  const path = getTouchPath(instance);
  const responder = await findTouchResponder(path, init);
  const { calledEventTypes } =
    responder != null
      ? await dispatchPressabilityEvent(responder.instance, [eventType], event, path[0])
      : { calledEventTypes: [] };
  if (calledEventTypes.length > 0) {
    return;
  }

  if (responder?.kind === 'responderHandlers') {
    ensurePressabilityConfigIsAvailable();
  }

  warnAboutUnhandledPressabilityEvent(instance, eventType, responder);
}
