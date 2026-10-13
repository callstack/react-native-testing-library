import type { TestInstance } from 'test-renderer';

import { isHostScrollView } from '../../helpers/host-component-names';
import { isEditableTextInput } from '../../helpers/text-input';
import type { Point, Size } from '../../types';
import { nativeState } from './native-state';
import type { EventProps } from './types';

const SCROLL_EVENTS = [
  'scroll',
  'scrollBeginDrag',
  'scrollEndDrag',
  'momentumScrollBegin',
  'momentumScrollEnd',
];

export function updateNativeStateFromEvent(
  instance: TestInstance,
  unprefixedEventType: string,
  value: unknown,
): boolean {
  if (
    unprefixedEventType === 'changeText' &&
    typeof value === 'string' &&
    isEditableTextInput(instance)
  ) {
    nativeState.valueForInstance.set(instance, value);
    return true;
  }

  if (eventType === 'change' && isEditableTextInput(instance)) {
    const text = tryGetText(value);
    if (text != null) {
      nativeState.valueForInstance.set(instance, text);
      return true;
    }
  }

  if (SCROLL_EVENTS.includes(eventType) && isHostScrollView(instance)) {
    const contentOffset = tryGetContentOffset(value);
    if (contentOffset) {
      nativeState.contentOffsetForInstance.set(instance, contentOffset);
      return true;
    }
  }

  if (unprefixedEventType === 'layout') {
    const layoutSize = tryGetLayoutSize(value);
    if (layoutSize) {
      nativeState.layoutSizeForInstance.set(instance, layoutSize);
      return true;
    }
  }

  return false;
}

/**
 * Returns `nativeEvent` fields a device fills from native state, to merge onto a default payload.
 * Expects event type without the `on*` prefix (see `normalizeEventType`).
 */
export function getNativeStateEventProps(
  instance: TestInstance,
  eventType: string,
): EventProps | undefined {
  if (SCROLL_EVENTS.includes(eventType) && isHostScrollView(instance)) {
    const layoutSize = nativeState.layoutSizeForInstance.get(instance);
    // Copied, so that merging passed props onto the payload doesn't change native state.
    return layoutSize ? { layoutMeasurement: { ...layoutSize } } : undefined;
  }

  return undefined;
}

function tryGetText(event: unknown): string | null {
  try {
    // @ts-expect-error: try to extract text from the event value
    const text = event?.nativeEvent?.text;
    if (typeof text === 'string') {
      return text;
    }
  } catch {
    // Do nothing
  }

  return null;
}

function tryGetContentOffset(event: unknown): Point | null {
  try {
    const contentOffset = getNativeEventField(event, 'contentOffset');
    const x = contentOffset?.x;
    const y = contentOffset?.y;

    if (typeof x === 'number' || typeof y === 'number') {
      return {
        x: toFiniteNumber(x),
        y: toFiniteNumber(y),
      };
    }
  } catch {
    // Do nothing
  }

  return null;
}

function tryGetLayoutSize(event: unknown): Size | null {
  try {
    const layout = getNativeEventField(event, 'layout');
    const width = layout?.width;
    const height = layout?.height;

    if (typeof width === 'number' || typeof height === 'number') {
      return {
        width: toFiniteNumber(width),
        height: toFiniteNumber(height),
      };
    }
  } catch {
    // Do nothing
  }

  return null;
}

function getNativeEventField(event: unknown, name: string) {
  const nativeEvent = isObject(event) ? event.nativeEvent : undefined;
  const field = isObject(nativeEvent) ? nativeEvent[name] : undefined;
  return isObject(field) ? field : undefined;
}

function toFiniteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
