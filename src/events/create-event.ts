import { getConfig } from '../config';
import type { Point, Size, TextRange } from '../types';
import { wrapNativeEvent } from './legacy/builders/base';
import type { NativeEventPayload, SyntheticEvent } from './modern/event';
import { createEvent as createModernEvent } from './modern/event';
import { getEventTypeConfig } from './modern/event-types';
import type { ScrollEventType } from './shared/event-types';
import type { ScrollNativeEventOptions } from './shared/payloads';
import {
  buildAccessibilityActionNativeEvent,
  buildBlurNativeEvent,
  buildContentSizeChangeNativeEvent,
  buildEndEditingNativeEvent,
  buildFocusNativeEvent,
  buildKeyPressNativeEvent,
  buildScrollNativeEvent,
  buildSubmitEditingNativeEvent,
  buildTextChangeNativeEvent,
  buildTextSelectionChangeNativeEvent,
} from './shared/payloads';

export type LegacyEvent = ReturnType<typeof wrapNativeEvent<NativeEventPayload>>;

export function createEvent(
  eventType: string,
  nativeEvent: NativeEventPayload,
): LegacyEvent | SyntheticEvent {
  if (getEventTypeConfig(eventType) == null) {
    throw new Error(`"${eventType}" is not a native event type. Use invokeEventHandler() instead.`);
  }

  if (getConfig().eventSystem === 'legacy') {
    return wrapNativeEvent(nativeEvent);
  }

  return createModernEvent(eventType, { nativeEvent });
}

export function buildFocusEvent() {
  return createEvent('focus', buildFocusNativeEvent());
}

export function buildBlurEvent() {
  return createEvent('blur', buildBlurNativeEvent());
}

export function buildAccessibilityActionEvent(actionName: string) {
  return createEvent('accessibilityAction', buildAccessibilityActionNativeEvent(actionName));
}

export function buildScrollEvent(
  eventType: ScrollEventType,
  offset?: Point,
  options?: ScrollNativeEventOptions,
) {
  return createEvent(eventType, buildScrollNativeEvent(offset, options));
}

export function buildTextChangeEvent(text: string, range: TextRange) {
  return createEvent('change', buildTextChangeNativeEvent(text, range));
}

export function buildKeyPressEvent(key: string) {
  return createEvent('keyPress', buildKeyPressNativeEvent(key));
}

export function buildSubmitEditingEvent(text: string) {
  return createEvent('submitEditing', buildSubmitEditingNativeEvent(text));
}

export function buildEndEditingEvent(text: string) {
  return createEvent('endEditing', buildEndEditingNativeEvent(text));
}

export function buildTextSelectionChangeEvent(range: TextRange) {
  return createEvent('selectionChange', buildTextSelectionChangeNativeEvent(range));
}

export function buildContentSizeChangeEvent(size: Size) {
  return createEvent('contentSizeChange', buildContentSizeChangeNativeEvent(size));
}
